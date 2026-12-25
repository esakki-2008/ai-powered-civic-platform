from datetime import datetime, timedelta, timezone
from collections import defaultdict
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.issue import CivicIssue, IssueUpdate
from app.models.notification import CivicNotification
from app.models.user import User
from app.routers.auth import get_current_user

router = APIRouter(tags=["Civic Operations"])
DEPARTMENT_BY_CATEGORY = {
    "Roads": "Roads & Public Works",
    "Water Supply": "Water Supply",
    "Waste Management": "Solid Waste Management",
    "Streetlights": "Electrical Services",
    "Drainage": "Drainage & Sewerage",
    "Traffic": "Traffic Management",
    "Other": "General Civic Services",
}
SLA_HOURS = {"High": 24, "Medium": 72, "Low": 120}

def require_admin(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user

class AssignmentRequest(BaseModel):
    department: str = Field(min_length=2, max_length=100)
    note: str | None = Field(default=None, max_length=1000)

def _priority(db, issue_id):
    from app.models.ai_analysis import AIAnalysis
    analysis = db.query(AIAnalysis).filter(AIAnalysis.issue_id == issue_id).first()
    return analysis.priority_level if analysis else "Medium"

def _deadline(issue, priority):
    created = issue.created_at
    if not created:
        return None
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return created + timedelta(hours=SLA_HOURS.get(priority, 72))

@router.get("/admin/operations")
def operations_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    issues = db.query(CivicIssue).order_by(CivicIssue.created_at.desc()).all()
    now = datetime.now(timezone.utc)
    rows = []
    for issue in issues:
        priority = _priority(db, issue.id)
        due = _deadline(issue, priority)
        resolved = issue.status == "Resolved"
        overdue = bool(due and due < now and not resolved)
        rows.append({
            "issue_id": issue.id, "title": issue.title, "category": issue.category,
            "status": issue.status, "priority": priority,
            "department": issue.assigned_department or DEPARTMENT_BY_CATEGORY.get(issue.category, "General Civic Services"),
            "assigned": bool(issue.assigned_department),
            "due_at": due.isoformat() if due else None, "overdue": overdue,
            "hours_remaining": round((due-now).total_seconds()/3600, 1) if due and not resolved else None,
            "latitude": issue.latitude, "longitude": issue.longitude,
        })
    # Deterministic coordinate-grid clustering (roughly 100m latitude bands); no external map/AI service.
    clusters = defaultdict(list)
    for row in rows:
        if row["latitude"] is not None and row["longitude"] is not None:
            key = (round(row["latitude"], 3), round(row["longitude"], 3))
            clusters[key].append(row)
    hotspots = [{"latitude": key[0], "longitude": key[1], "complaint_count": len(items),
                 "categories": sorted({item["category"] for item in items}),
                 "issue_ids": [item["issue_id"] for item in items]}
                for key, items in clusters.items() if len(items) >= 2]
    return {"items": rows, "overdue_count": sum(row["overdue"] for row in rows),
            "unassigned_count": sum(not row["assigned"] for row in rows if row["status"] != "Resolved"),
            "hotspots": hotspots,
            "sla_policy_hours": SLA_HOURS}

@router.patch("/admin/issues/{issue_id}/assignment")
def assign_department(issue_id: int, data: AssignmentRequest, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    previous = issue.assigned_department
    issue.assigned_department = data.department.strip()
    note = data.note or f"Department assigned: {issue.assigned_department}"
    db.add(IssueUpdate(issue_id=issue.id, changed_by=admin.id, old_status=issue.status, new_status=issue.status, note=note))
    db.add(CivicNotification(user_id=issue.reported_by, issue_id=issue.id,
        title="Complaint assigned", message=f"Your complaint CS-{issue.id:04d} has been assigned to {issue.assigned_department}."))
    db.commit()
    return {"issue_id": issue.id, "previous_department": previous, "department": issue.assigned_department}

@router.get("/notifications")
def my_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(CivicNotification).filter(CivicNotification.user_id == current_user.id).order_by(CivicNotification.created_at.desc()).limit(100).all()
    return [{"id": n.id, "issue_id": n.issue_id, "title": n.title, "message": n.message,
             "is_read": n.is_read, "created_at": n.created_at} for n in items]

@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(CivicNotification).filter(CivicNotification.id == notification_id, CivicNotification.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Notification not found")
    item.is_read = True
    db.commit()
    return {"id": item.id, "is_read": True}
