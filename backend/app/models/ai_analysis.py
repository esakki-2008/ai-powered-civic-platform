from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.sql import func
from app.database import Base

class AIAnalysis(Base):
    __tablename__ = "ai_analyses"

    id = Column(Integer, primary_key=True, index=True)
    issue_id = Column(Integer, ForeignKey("civic_issues.id"), unique=True, nullable=False, index=True)
    predicted_category = Column(String(60), nullable=False)
    confidence = Column(Float, nullable=False)
    priority_score = Column(Integer, nullable=False)
    priority_level = Column(String(20), nullable=False)
    duplicate_of_id = Column(Integer, ForeignKey("civic_issues.id"), nullable=True)
    duplicate_similarity = Column(Float, nullable=True)
    summary = Column(Text, nullable=True)
    review_required = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
