from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field

class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class IssueResponse(BaseModel):
    id: int
    title: str
    description: str
    category: str
    location: str
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    status: str
    image_path: str | None = None
    reported_by: int
    created_at: datetime | None = None
    updated_at: datetime | None = None
    model_config = ConfigDict(from_attributes=True)

class StatusUpdate(BaseModel):
    status: str = Field(pattern="^(Submitted|Under Review|In Progress|Resolved|Rejected)$")
    note: str | None = Field(default=None, max_length=1000)

class IssueUpdateResponse(BaseModel):
    id: int
    issue_id: int
    changed_by: int
    old_status: str | None
    new_status: str
    note: str | None
    created_at: datetime | None = None
    model_config = ConfigDict(from_attributes=True)
