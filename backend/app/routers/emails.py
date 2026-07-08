import httpx
import base64
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..models.email import EmailInbox
from ..models.user import UserAccount
from ..schemas.email import Email, EmailReply, EmailSend, DraftRequest, SearchRequest, AssistantChatRequest
from ..modules.ai_service import AIService
from email.message import EmailMessage
import re

router = APIRouter(prefix="/api/emails", tags=["emails"])
ai_service = AIService()


# pyrefly: ignore [missing-import]
from bs4 import BeautifulSoup

def get_body_from_payload(payload):
    # Try to find text/plain first, if not, find text/html
    body_text = None
    body_html = None
    
    def extract_parts(parts):
        nonlocal body_text, body_html
        for part in parts:
            if part.get('mimeType') == 'text/plain':
                data = part.get('body', {}).get('data')
                if data:
                    data = data.replace('-', '+').replace('_', '/')
                    data += "=" * ((4 - len(data) % 4) % 4)
                    body_text = base64.b64decode(data).decode('utf-8', errors='ignore')
            elif part.get('mimeType') == 'text/html':
                data = part.get('body', {}).get('data')
                if data:
                    data = data.replace('-', '+').replace('_', '/')
                    data += "=" * ((4 - len(data) % 4) % 4)
                    body_html = base64.b64decode(data).decode('utf-8', errors='ignore')
            elif 'parts' in part:
                extract_parts(part['parts'])
                
    if 'parts' in payload:
        extract_parts(payload['parts'])
    else:
        # Sometimes body is directly in payload
        mime_type = payload.get('mimeType')
        data = payload.get('body', {}).get('data')
        if data:
            data = data.replace('-', '+').replace('_', '/')
            data += "=" * ((4 - len(data) % 4) % 4)
            decoded = base64.b64decode(data).decode('utf-8', errors='ignore')
            if mime_type == 'text/html':
                body_html = decoded
            else:
                body_text = decoded

    if body_text:
        return body_text
    elif body_html:
        soup = BeautifulSoup(body_html, 'html.parser')
        return soup.get_text(separator=' ', strip=True)
    
    return "No text body found."

@router.post("/sync")
async def sync_emails(email: str, db: Session = Depends(get_db)):
    user = db.query(UserAccount).filter(UserAccount.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if user.provider != "google":
        raise HTTPException(status_code=400, detail="Only Gmail sync is currently supported")
        
    headers = {"Authorization": f"Bearer {user.access_token}"}
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        # Get list of messages
        response = await client.get(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=15&labelIds=INBOX",
            headers=headers
        )
        if response.status_code != 200:
            raise HTTPException(status_code=response.status_code, detail="Failed to fetch from Gmail API. Token might be expired.")
            
        messages = response.json().get('messages', [])
        synced_count = 0
        
        for msg in messages:
            msg_id = msg['id']
            # Check if we already synced this email
            existing = db.query(EmailInbox).filter(EmailInbox.message_id == msg_id).first()
            if existing:
                continue
                
            # Fetch full email details
            msg_response = await client.get(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{msg_id}?format=full",
                headers=headers
            )
            msg_data = msg_response.json()
            
            payload = msg_data.get('payload', {})
            headers_list = payload.get('headers', [])
            subject = next((h['value'] for h in headers_list if h['name'].lower() == 'subject'), "No Subject")
            sender = next((h['value'] for h in headers_list if h['name'].lower() == 'from'), "Unknown")
            
            body = get_body_from_payload(payload)
            
            # Process with AI
            full_text = f"Subject: {subject}\n\n{body[:2000]}" # Limit to 2000 chars for AI speed
            ai_data = await ai_service.process_email(full_text, email)
            
            new_email = EmailInbox(
                provider="gmail",
                owner_email=email,
                message_id=msg_id,
                subject=subject,
                sender=sender,
                body=body,
                category=ai_data["category"],
                priority=ai_data["priority"],
                summary=ai_data["summary"],
                suggested_reply=ai_data["suggested_reply"],
                is_spam=ai_data.get("is_spam", False),
                sentiment=ai_data.get("sentiment", "neutral"),
                suggested_action=ai_data.get("suggested_action", "No action needed"),
                follow_up_reminder=ai_data.get("follow_up_reminder", "None")
            )
            db.add(new_email)
            synced_count += 1
            
        db.commit()
        return {"status": "success", "synced_count": synced_count}

@router.get("/", response_model=List[Email])
def get_emails(email: Optional[str] = None, skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    query = db.query(EmailInbox)
    if email:
        query = query.filter(EmailInbox.owner_email == email)
    emails = query.order_by(EmailInbox.received_date.desc()).offset(skip).limit(limit).all()
    return emails

@router.post("/reply")
async def send_reply(reply: EmailReply, db: Session = Depends(get_db)):
    user = db.query(UserAccount).filter(UserAccount.email == reply.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    original_email = db.query(EmailInbox).filter(EmailInbox.message_id == reply.message_id).first()
    if not original_email:
        raise HTTPException(status_code=404, detail="Original email not found")

    # Construct the MIME message
    message = EmailMessage()
    message.set_content(reply.reply_text)
    message["To"] = reply.to_email
    message["From"] = user.email
    message["Subject"] = reply.subject
    
    # Threading headers
    message["In-Reply-To"] = original_email.message_id
    message["References"] = original_email.message_id

    # Base64url encode as required by Gmail API
    encoded_message = base64.urlsafe_b64encode(message.as_bytes()).decode()

    headers = {"Authorization": f"Bearer {user.access_token}"}
    payload = {"raw": encoded_message}

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            headers=headers,
            json=payload
        )
        
        if response.status_code != 200:
            error_details = response.text
            print("GMAIL API ERROR:", error_details)
            raise HTTPException(status_code=response.status_code, detail=f"Gmail API Error: {error_details}")
            
        return {"status": "success", "message_id": response.json().get("id")}

@router.post("/send")
async def send_new_email(email_data: EmailSend, db: Session = Depends(get_db)):
    user = db.query(UserAccount).filter(UserAccount.email == email_data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Construct the MIME message
    message = EmailMessage()
    message.set_content(email_data.body)
    message["To"] = email_data.to_email
    message["From"] = user.email
    message["Subject"] = email_data.subject

    # Base64url encode as required by Gmail API
    encoded_message = base64.urlsafe_b64encode(message.as_bytes()).decode()

    headers = {"Authorization": f"Bearer {user.access_token}"}
    payload = {"raw": encoded_message}

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            headers=headers,
            json=payload
        )
        
        if response.status_code != 200:
            error_details = response.text
            print("GMAIL API ERROR:", error_details)
            raise HTTPException(status_code=response.status_code, detail=f"Gmail API Error: {error_details}")
            
        return {"status": "success", "message_id": response.json().get("id")}

@router.post("/generate_draft")
async def generate_draft(request: DraftRequest, db: Session = Depends(get_db)):
    email = db.query(EmailInbox).filter(EmailInbox.message_id == request.message_id).first()
    if not email:
        raise HTTPException(status_code=404, detail="Email not found")
        
    context = f"Sender: {email.sender}\nSubject: {email.subject}\nBody: {email.body[:1000]}"
    draft = await ai_service.generate_email_draft(context, request.strategy, request.executive_email, request.custom_prompt)
    return {"draft": draft}

@router.post("/search")
async def ai_search_emails(request: SearchRequest, db: Session = Depends(get_db)):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Search query is required.")
        
    # Get recent emails (limit to 50 for context size)
    emails = db.query(EmailInbox).order_by(EmailInbox.received_date.desc()).limit(50).all()
    if not emails:
        return {"results": []}
        
    # 1. Try standard text matching first (much faster and more reliable for usernames/keywords)
    query_lower = request.query.lower()
    text_matched_results = []
    for e in emails:
        if query_lower in (e.sender or "").lower() or \
           query_lower in (e.subject or "").lower() or \
           query_lower in (e.body or "").lower():
            text_matched_results.append(e)
            
    if text_matched_results:
        return {"results": text_matched_results}

    # 2. If no text match, fall back to AI semantic search
    emails_data = [{"message_id": e.message_id, "subject": e.subject, "sender": e.sender, "summary": e.summary} for e in emails]
    
    import json
    try:
        matched_ids_json = await ai_service.ai_search(request.query, json.dumps(emails_data))
        matched_ids = json.loads(matched_ids_json)
        
        # Filter emails based on matched IDs
        if isinstance(matched_ids, list):
            results = [e for e in emails if e.message_id in matched_ids]
            return {"results": results}
        else:
            return {"results": []}
    except Exception as e:
        print("Search error:", e)
        return {"results": []}

@router.post("/assistant")
async def ask_assistant(request: AssistantChatRequest, db: Session = Depends(get_db)):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Query is required.")
        
    context = ""
    if request.message_id:
        email = db.query(EmailInbox).filter(EmailInbox.message_id == request.message_id).first()
        if email:
            context = f"Email Subject: {email.subject}\nSender: {email.sender}\nSummary: {email.summary}\nBody: {email.body[:500]}"
            
    reply = await ai_service.ask_assistant(request.query, context, executive_email=request.email)
    return {"reply": reply}
