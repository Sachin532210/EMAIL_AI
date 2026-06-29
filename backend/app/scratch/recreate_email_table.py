import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import engine, Base
from app.models.email import EmailInbox

print("Dropping email_inbox table...")
EmailInbox.__table__.drop(engine, checkfirst=True)
print("Creating email_inbox table...")
EmailInbox.__table__.create(engine)
print("Done!")
