from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.issue import CivicIssue, IssueUpdate
from app.models.user import User
from app.models.notification import CivicNotification
from app.routers.auth import get_current_user
from app.schemas import IssueResponse, IssueUpdateResponse, StatusUpdate

router = APIRouter(prefix="/admin", tags=["Administration"])
VALID_STATUSES = {"Under Review", "In Progress", "Resolved", "Rejected"}

def require_admin(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user

@router.get("/issues", response_model=list[IssueResponse])
def list_all_issues(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(CivicIssue).order_by(CivicIssue.created_at.desc()).all()

@router.patch("/issues/{issue_id}/status", response_model=IssueResponse)
def update_issue_status(issue_id: int, data: StatusUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if data.status not in VALID_STATUSES:
        raise HTTPException(status_code=422, detail="Invalid status transition")
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    previous = issue.status
    issue.status = data.status
    db.add(IssueUpdate(issue_id=issue.id, changed_by=admin.id, old_status=previous, new_status=data.status, note=data.note))
    if previous != data.status:
        db.add(CivicNotification(user_id=issue.reported_by, issue_id=issue.id, title="Complaint status updated", message=f"Your complaint CS-{issue.id:04d} changed from {previous} to {data.status}."))
    db.commit()
    db.refresh(issue)
    return issue

@router.get("/issues/{issue_id}/history", response_model=list[IssueUpdateResponse])
def get_issue_history(issue_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if not db.query(CivicIssue).filter(CivicIssue.id == issue_id).first():
        raise HTTPException(status_code=404, detail="Complaint not found")
    return db.query(IssueUpdate).filter(IssueUpdate.issue_id == issue_id).order_by(IssueUpdate.created_at.asc()).all()
