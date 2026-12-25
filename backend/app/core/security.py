from dotenv import load_dotenv
load_dotenv()

import os
from datetime import datetime, timedelta, timezone
import jwt
from pwdlib import PasswordHash

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
DEVELOPMENT_SECRET = "local-development-secret-change-before-deploy"
SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not SECRET_KEY:
    if ENVIRONMENT == "production":
        raise RuntimeError("JWT_SECRET_KEY must be configured in production.")
    SECRET_KEY = DEVELOPMENT_SECRET

if ENVIRONMENT == "production":
    if SECRET_KEY == DEVELOPMENT_SECRET or len(SECRET_KEY) < 32:
        raise RuntimeError("Production JWT_SECRET_KEY must be a strong secret of at least 32 characters.")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
password_hash = PasswordHash.recommended()

def hash_password(password: str) -> str:
    return password_hash.hash(password)

def verify_password(password: str, hashed_password: str) -> bool:
    return password_hash.verify(password, hashed_password)

def create_access_token(user_id: int) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(user_id), "exp": expires}, SECRET_KEY, algorithm=ALGORITHM)

def decode_access_token(token: str):
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
