from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from ..models.email import ProviderEnum, CategoryEnum, PriorityEnum

# We will redefine Enums here or import from models to decouple if needed.
# For simplicity, importing from models or redefining is common. Redefining for strict schema isolation:
from enum import Enum

class ProviderSchema(str, Enum):
    OUTLOOK = "outlook"
    GMAIL = "gmail"

class CategorySchema(str, Enum):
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

class PrioritySchema(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class EmailBase(BaseModel):
    provider: ProviderSchema
    message_id: str
    subject: str
    sender: str
    body: str
    category: Optional[CategorySchema] = None
    priority: Optional[PrioritySchema] = None
    summary: Optional[str] = None
    suggested_reply: Optional[str] = None
    is_spam: Optional[bool] = False
    sentiment: Optional[str] = None
    suggested_action: Optional[str] = None
    follow_up_reminder: Optional[str] = None

class EmailCreate(EmailBase):
    received_date: Optional[datetime] = None

class Email(EmailBase):
    id: int
    received_date: datetime

    class Config:
        from_attributes = True

class EmailMetrics(BaseModel):
    total_high_priority: int
    total_approvals: int
    total_complaints: int
    total_meetings: int

class EmailReply(BaseModel):
    email: str
    message_id: str
    reply_text: str
    to_email: str
    subject: str

class EmailSend(BaseModel):
    email: str
    to_email: str
    subject: str
    body: str

class DraftRequest(BaseModel):
    message_id: str
    strategy: str
    executive_email: Optional[str] = None
    custom_prompt: Optional[str] = None

class AssistantChatRequest(BaseModel):
    query: str
    message_id: Optional[str] = None
    email: Optional[str] = None

class SearchRequest(BaseModel):
    query: str
