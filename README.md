# CivicSense AI

**AI-powered Civic Issue Reporting and Intelligence Platform for Dombivli and Kalyan-Dombivli.**

CivicSense AI is a responsive web application that helps citizens report and track civic issues while giving municipal administrators tools to review complaints, coordinate operations and understand issue patterns.

## Core capabilities

### Citizen experience
- Register and sign in as a citizen.
- Submit civic complaints with descriptions, categories, locations and optional photos.
- Track complaint status and view status history.
- View complaint locations and active public road-closure notices.

### Administrative workspace
- Review and manage incoming complaints.
- View complaint locations on a map.
- Use AI-assisted issue classification, priority detection, duplicate detection and complaint summaries.
- Review analytics and run bulk analysis on pending complaints.
- Monitor service-level targets and operational queues.
- View department suggestions, notifications and complaint timelines.
- Publish road-closure notices and mark roads as reopened.

AI outputs and suggested detours are decision-support information. Administrators should review suggestions, and public notices should be verified before publication.

## Technology stack

- **Frontend:** React, Vite and CSS
- **Backend:** Python, FastAPI and SQLAlchemy
- **Database:** SQLite for local development; database configuration is environment-driven
- **Maps:** Leaflet
- **Testing:** Pytest and frontend production build checks through GitHub Actions

## Repository structure

```text
.
├── .github/workflows/       # CI workflow
├── backend/
│   ├── app/                 # FastAPI application, models, routers and services
│   ├── tests/               # Backend tests
│   ├── .env.example         # Backend environment template
│   └── README.md            # Backend setup and API notes
├── frontend/
│   ├── src/                 # React application and components
│   ├── .env.example         # Frontend environment template
│   └── README.md            # Frontend setup
├── docs/                    # Milestone reports and project documentation
├── diagrams/                # Architecture and database diagrams
├── research/                # Problem and user research
└── screenshots/             # Project evidence and diagrams
```

## Run locally (Windows PowerShell)

### 1. Backend

Open a terminal:

```powershell
cd D:\CivicAI-Platform\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

Backend API documentation: http://127.0.0.1:8000/docs

### 2. Frontend

Open a second terminal:

```powershell
cd D:\CivicAI-Platform\frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal (normally http://localhost:5173). Configure `VITE_API_URL` in `frontend/.env` if the backend uses a different URL.

## Tests and build

Backend tests:

```powershell
cd D:\CivicAI-Platform\backend
python -m pytest -q tests
```

Frontend production build:

```powershell
cd D:\CivicAI-Platform\frontend
npm run build
```

GitHub Actions runs the backend test suite and frontend production build for pull requests and pushes configured in the workflow.

## Configuration and security

- Copy the example environment files and set deployment-specific values locally.
- Use a strong, unique `JWT_SECRET_KEY` in any deployed environment.
- Configure `DATABASE_URL`, `UPLOAD_DIR` and `CORS_ORIGINS` for the target environment.
- Never commit real `.env` files, database files, uploaded user images, credentials, access tokens or personal data.
- Use fictional test accounts and reports for demonstrations.
- Local SQLite storage and local file uploads are intended for development/demo use; production deployment requires persistent database and file storage.

## Project documentation

- [Milestone 1 — Research and Planning](docs/milestone_1_report.md)
- [Milestone 3 — AI Analytics and Operations](docs/milestone_3_report.md)
- [Project requirements](docs/project_requirements.md)
- [Project scope](docs/project_scope.md)
- [System architecture diagram](diagrams/system_architecture.mmd)
- [Database ER diagram](diagrams/database_er_diagram.mmd)

## Project status

The repository contains the implemented core platform and Milestone 3 analytics/operations work. A public production deployment is not implied by the presence of this source code; deployment and production-readiness checks must be completed separately.
