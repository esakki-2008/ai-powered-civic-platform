from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.ai_analysis import AIAnalysis
from app.models.issue import CivicIssue
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.ai_engine import classify_issue, calculate_priority, find_duplicate, create_summary

router = APIRouter(prefix="/ai", tags=["AI Intelligence"])

@router.post("/analyze/{issue_id}")
def analyze_issue(issue_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if issue.reported_by != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You cannot analyze this complaint")

    classification = classify_issue(issue.title, issue.description)
    priority = calculate_priority(issue.title, issue.description)
    others = db.query(CivicIssue).filter(CivicIssue.id != issue.id).all()
    duplicate = find_duplicate(issue.title, issue.description, others, latitude=issue.latitude, longitude=issue.longitude, category=issue.category, location=issue.location)

    analysis = db.query(AIAnalysis).filter(AIAnalysis.issue_id == issue.id).first()
    if analysis is None:
        analysis = AIAnalysis(issue_id=issue.id)
        db.add(analysis)

    analysis.predicted_category = classification["category"]
    analysis.confidence = classification["confidence"]
    analysis.priority_score = priority["score"]
    analysis.priority_level = priority["level"]
    analysis.duplicate_of_id = duplicate["issue_id"]
    analysis.duplicate_similarity = duplicate["similarity"]
    analysis.summary = create_summary(issue.title, issue.description)
    analysis.review_required = bool(classification.get("manual_review", False))

    db.commit()
    db.refresh(analysis)

    return {
        "issue_id": issue.id,
        "classification": classification,
        "priority": priority,
        "duplicate": duplicate,
        "summary": analysis.summary,
        "review_required": analysis.review_required,
        "note": "AI-generated suggestions. Administrator verification is required."
    }

@router.get("/analysis/{issue_id}")
def get_analysis(issue_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    issue = db.query(CivicIssue).filter(CivicIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if issue.reported_by != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You cannot view this analysis")

    analysis = db.query(AIAnalysis).filter(AIAnalysis.issue_id == issue_id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="AI analysis not found")

    return {
        "issue_id": analysis.issue_id,
        "predicted_category": analysis.predicted_category,
        "confidence": analysis.confidence,
        "priority_score": analysis.priority_score,
        "priority_level": analysis.priority_level,
        "duplicate_of_id": analysis.duplicate_of_id,
        "duplicate_similarity": analysis.duplicate_similarity,
        "summary": analysis.summary,
        "review_required": analysis.review_required,
    }


@router.post("/analyze-pending")
def analyze_pending(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Analyse all complaints that do not yet have a saved AI analysis."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")

    analyzed_ids = db.query(AIAnalysis.issue_id).all()
    analyzed_set = {row[0] for row in analyzed_ids}
    pending = db.query(CivicIssue).filter(~CivicIssue.id.in_(analyzed_set)).all() if analyzed_set else db.query(CivicIssue).all()

    completed = []
    for issue in pending:
        classification = classify_issue(issue.title, issue.description)
        priority = calculate_priority(issue.title, issue.description)
        others = db.query(CivicIssue).filter(CivicIssue.id != issue.id).all()
        duplicate = find_duplicate(issue.title, issue.description, others, latitude=issue.latitude, longitude=issue.longitude, category=issue.category, location=issue.location)
        analysis = AIAnalysis(
            issue_id=issue.id,
            predicted_category=classification["category"],
            confidence=classification["confidence"],
            priority_score=priority["score"],
            priority_level=priority["level"],
            duplicate_of_id=duplicate["issue_id"],
            duplicate_similarity=duplicate["similarity"],
            summary=create_summary(issue.title, issue.description),
            review_required=bool(classification.get("manual_review", False)),
        )
        db.add(analysis)
        completed.append(issue.id)

    db.commit()
    return {
        "analyzed_count": len(completed),
        "issue_ids": completed,
        "message": f"AI analysis completed for {len(completed)} pending complaint(s).",
        "note": "AI-generated suggestions. Administrator verification is required."
    }

@router.get("/analytics")
def get_analytics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")

    issues = db.query(CivicIssue).all()
    analyses = db.query(AIAnalysis).all()
    categories, statuses = {}, {}
    priorities = {"High": 0, "Medium": 0, "Low": 0}

    for issue in issues:
        categories[issue.category] = categories.get(issue.category, 0) + 1
        statuses[issue.status] = statuses.get(issue.status, 0) + 1
    for item in analyses:
        if item.priority_level in priorities:
            priorities[item.priority_level] += 1

    resolved_count = statuses.get("Resolved", 0)
    active_count = sum(count for status, count in statuses.items() if status in {"Submitted", "Under Review", "In Progress"})
    unanalyzed_count = max(0, len(issues) - len(analyses))
    top_category = max(categories.items(), key=lambda item: item[1])[0] if categories else None
    resolution_rate = round((resolved_count / len(issues)) * 100, 1) if issues else 0.0

    return {
        "total_issues": len(issues),
        "analyzed_issues": len(analyses),
        "unanalyzed_issues": unanalyzed_count,
        "active_issues": active_count,
        "resolved_issues": resolved_count,
        "resolution_rate": resolution_rate,
        "top_category": top_category,
        "category_counts": categories,
        "status_counts": statuses,
        "priority_counts": priorities,
        "duplicate_count": sum(1 for item in analyses if item.duplicate_of_id is not None)
    }
