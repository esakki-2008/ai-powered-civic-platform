from contextlib import asynccontextmanager
import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from app.database import Base, engine
from app import models  # noqa: F401
from app.routers import auth, issues, admin, ai

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Additive migration for existing installations that predate complaint map pins.
    columns = {column["name"] for column in inspect(engine).get_columns("civic_issues")}
    with engine.begin() as connection:
        if "latitude" not in columns:
            connection.execute(text("ALTER TABLE civic_issues ADD COLUMN latitude FLOAT"))
        if "longitude" not in columns:
            connection.execute(text("ALTER TABLE civic_issues ADD COLUMN longitude FLOAT"))
    Path(os.getenv("UPLOAD_DIR", "uploads")).mkdir(parents=True, exist_ok=True)
    yield

app = FastAPI(title="CivicSense AI", description="AI-powered Civic Issue Reporting and Intelligence Platform", version="1.0.0", lifespan=lifespan)
origins = [item.strip() for item in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if item.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.include_router(auth.router)
app.include_router(issues.router)
app.include_router(admin.router)
app.include_router(ai.router)

@app.get("/", tags=["Health"])
def root():
    return {"message": "Welcome to CivicSense AI", "status": "running", "version": "1.0.0"}

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}

