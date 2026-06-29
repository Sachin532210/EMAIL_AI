import asyncio
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models.email import EmailInbox

def check_db():
    db = SessionLocal()
    emails = db.query(EmailInbox).order_by(EmailInbox.received_date.desc()).all()
    print(f"Total emails in DB: {len(emails)}")
    for e in emails:
        print(f"- {e.subject} | {e.sender} | Cat: {e.category} | is_spam: {e.is_spam}")

if __name__ == "__main__":
    check_db()
