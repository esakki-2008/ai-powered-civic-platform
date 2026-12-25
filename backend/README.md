CivicSense AI Backend
=====================

FastAPI backend for Milestone 2: authentication, civic issue reporting, image uploads and complaint tracking.

Windows PowerShell setup
------------------------

    cd backend
    python -m venv .venv
    .\.venv\Scripts\Activate.ps1
    python -m pip install --upgrade pip
    pip install -r requirements.txt
    Copy-Item .env.example .env
    uvicorn app.main:app --reload

Open http://127.0.0.1:8000/docs.

API overview
------------

- POST /auth/register — register a citizen using JSON.
- POST /auth/login — OAuth2 form login; enter the user's email in Swagger's username field.
- GET /auth/me — current account profile.
- POST /issues — authenticated multipart issue report; optional JPEG/PNG/WEBP image, max 5 MB.
- GET /issues — list the signed-in citizen's complaints.
- GET /issues/{id} — view an owned complaint.
- GET /issues/{id}/history — view status history.
- GET /issues/{id}/image — securely retrieve an attached image.
- GET /admin/issues — administrator complaint queue.
- PATCH /admin/issues/{id}/status — administrator status update.

Statuses: Submitted, Under Review, In Progress, Resolved, Rejected.

Registration intentionally creates citizen accounts only. Promote a trusted local test account to admin through a controlled database operation; never expose a public role-selection field. Local SQLite and local uploads are for development/demo only. Set a unique random JWT_SECRET_KEY before deployment. Do not commit .env, database files, uploads, real personal information or access tokens.

Run tests with: pytest -q
