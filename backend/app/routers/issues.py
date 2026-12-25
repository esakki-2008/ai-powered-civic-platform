import os
from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.issue import CivicIssue, IssueUpdate
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas import IssueResponse, IssueUpdateResponse

router = APIRouter(prefix="/issues", tags=["Civic Issues"])
ALLOWED_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "5")) * 1024 * 1024
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "uploads"))
CATEGORIES = {"Roads", "Water Supply", "Waste Management", "Streetlights", "Drainage", "Traffic", "Other"}

@router.post("", response_model=IssueResponse, status_code=status.HTTP_201_CREATED)
async def create_issue(title: str = Form(min_length=5, max_length=200), description: str = Form(min_length=10, max_length=5000), category: str = Form(), location: str = Form(min_length=3, max_length=255), latitude: float | None = Form(default=None), longitude: float | None = Form(default=None), image: UploadFile | None = File(default=None), current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if category not in CATEGORIES:
        raise HTTPException(status_code=422, detail=f"Category must be one of: {', '.join(sorted(CATEGORIES))}")
    if (latitude is None) != (longitude is None):
        raise HTTPException(status_code=422, detail="Select both latitude and longitude, or leave both empty")
    if latitude is not None and not (-90 <= latitude <= 90):
        raise HTTPException(status_code=422, detail="Latitude must be between -90 and 90")
    if longitude is not None and not (-180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="Longitude must be between -180 and 180")
    saved_path = None
    if image and image.filename:
        extension = ALLOWED_TYPES.get(image.content_type or "")
        if not extension:
            raise HTTPException(status_code=415, detail="Only JPEG, PNG and WEBP images are allowed")
        content = await image.read(MAX_UPLOAD_BYTES + 1)
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Image exceeds the upload size limit")
        if not content:
            raise HTTPException(status_code=400, detail="Uploaded image is empty")
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        destination = UPLOAD_DIR / f"{uuid4().hex}{extension}"
        destination.write_bytes(content)
        saved_path = str(destination)
    issue = CivicIssue(title=title.strip(), description=description.strip(), category=category, location=location.strip(), latitude=latitude, longitude=longitude, image_path=saved_path, reported_by=current_user.id)
    db.add(issue)
    db.commit()
    db.refresh(issue)
    db.add(IssueUpdate(issue_id=issue.id, changed_by=current_user.id, old_status=None, new_status="Submitted", note="Issue reported"))
    db.commit()
    db.refresh(issue)
    return issue

@router.get("", response_model=list[IssueResponse])
def list_my_issues(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(CivicIssue).filter(CivicIssue.reported_by == current_user.id).order_by(CivicIssue.created_at.desc()).all()

@router.get("/{issue_id}", response_model=IssueResponse)
def get_issue(issue_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if issue.reported_by != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You cannot view this complaint")
    return issue

@router.get("/{issue_id}/history", response_model=list[IssueUpdateResponse])
def get_issue_history(issue_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if issue.reported_by != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You cannot view this complaint")
    return db.query(IssueUpdate).filter(IssueUpdate.issue_id == issue_id).order_by(IssueUpdate.created_at.asc()).all()

@router.get("/{issue_id}/image")
def get_issue_image(issue_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if issue.reported_by != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You cannot view this image")
    if not issue.image_path or not Path(issue.image_path).is_file():
        raise HTTPException(status_code=404, detail="No image found")
    return FileResponse(issue.image_path)
