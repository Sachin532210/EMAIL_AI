from sqlalchemy import Column, Integer, String, Text, DateTime, Enum, Boolean
from sqlalchemy.sql import func
import enum
from ..database import Base

class ProviderEnum(str, enum.Enum):
    OUTLOOK = "outlook"
    GMAIL = "gmail"

class CategoryEnum(str, enum.Enum):
    PRIMARY = "primary"
    PROMOTIONS = "promotions"
    SOCIAL = "social"
    UPDATES = "updates"
    SPAM = "spam"
    APPROVAL = "approval"
    COMPLAINT = "complaint"
    SALES_LEAD = "sales_lead"
    MEETING = "meeting"
    INFORMATION = "information"

class PriorityEnum(str, enum.Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class EmailInbox(Base):
    __tablename__ = "email_inbox"

    id = Column(Integer, primary_key=True, index=True)
    provider = Column(Enum(ProviderEnum), index=True)
    owner_email = Column(String(255), index=True)
    message_id = Column(String(255), unique=True, index=True)
    subject = Column(String(500))
    sender = Column(String(255), index=True)
    body = Column(Text)
    received_date = Column(DateTime(timezone=True), default=func.now())
    category = Column(Enum(CategoryEnum), index=True)
    priority = Column(Enum(PriorityEnum), index=True)
    summary = Column(Text)
    suggested_reply = Column(Text)
    is_spam = Column(Boolean, default=False)
    sentiment = Column(String(50))
    suggested_action = Column(String(255))
    follow_up_reminder = Column(String(255))
