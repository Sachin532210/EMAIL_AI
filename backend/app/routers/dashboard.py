from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.email import EmailInbox, CategoryEnum, PriorityEnum
from ..schemas.email import EmailMetrics

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/metrics", response_model=EmailMetrics)
def get_dashboard_metrics(db: Session = Depends(get_db)):
    high_priority = db.query(EmailInbox).filter(EmailInbox.priority == PriorityEnum.HIGH).count()
    approvals = db.query(EmailInbox).filter(EmailInbox.category == CategoryEnum.APPROVAL).count()
    complaints = db.query(EmailInbox).filter(EmailInbox.category == CategoryEnum.COMPLAINT).count()
    meetings = db.query(EmailInbox).filter(EmailInbox.category == CategoryEnum.MEETING).count()

    return EmailMetrics(
        total_high_priority=high_priority,
        total_approvals=approvals,
        total_complaints=complaints,
        total_meetings=meetings
    )
