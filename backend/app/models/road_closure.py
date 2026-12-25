from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.sql import func
from app.database import Base


class CivicRoadClosure(Base):
    __tablename__ = "civic_road_closures"

    id = Column(Integer, primary_key=True, index=True)
    road_name = Column(String(200), nullable=False)
    location = Column(String(255), nullable=False)
    reason = Column(String(500), nullable=False)
    detour = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    expected_end = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
