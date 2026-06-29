import asyncio
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models.email import EmailInbox
from app.modules.ai_service import AIService

async def fix_failed_emails():
    db = SessionLocal()
    ai = AIService()
    
    # Find all emails that have the fallback summary
    failed_emails = db.query(EmailInbox).filter(
        EmailInbox.summary == "AI analysis failed to generate valid JSON."
    ).all()
    
    if not failed_emails:
        print("No failed emails found in the database.")
        db.close()
        return

    print(f"Found {len(failed_emails)} emails with failed AI analysis. Reprocessing...")
    
    for email in failed_emails:
        print(f"Processing email ID: {email.message_id} (Subject: {email.subject})")
        
        # We need the full text for AI processing.
        # We'll construct it similar to how sync_emails does:
        full_text = f"Subject: {email.subject}\n\n{email.body[:2000]}"
        
        try:
            ai_data = await ai.process_email(full_text)
            
            # Update the email in the database
            email.category = ai_data["category"]
            email.priority = ai_data["priority"]
            email.summary = ai_data["summary"]
            email.suggested_reply = ai_data["suggested_reply"]
            email.is_spam = ai_data.get("is_spam", False)
            email.sentiment = ai_data.get("sentiment", "neutral")
            email.suggested_action = ai_data.get("suggested_action", "No action needed")
            email.follow_up_reminder = ai_data.get("follow_up_reminder", "None")
            
            db.commit()
            print("  -> Success")
        except Exception as e:
            print(f"  -> Failed to process: {e}")
            db.rollback()
            
    db.close()
    print("Done reprocessing.")

if __name__ == "__main__":
    asyncio.run(fix_failed_emails())
