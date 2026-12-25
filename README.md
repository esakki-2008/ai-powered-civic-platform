# CivicSense AI

AI-powered Civic Issue Reporting and Intelligence Platform.

## Milestone 2 — Core Platform

This branch contains the core platform implementation: citizen registration/login, issue reporting, optional photo uploads, complaint tracking and administrator status management.

### Project structure

- `backend/` — FastAPI, SQLAlchemy, SQLite development database, JWT authentication and REST endpoints.
- `frontend/` — React + Vite citizen/admin interface.
- `docs/` and `research/` — Milestone 1 research and planning artifacts.

### Run locally

1. Start the backend using `backend/README.md`.
2. Start the frontend using `frontend/README.md`.
3. Open the Vite URL shown in the terminal (normally http://localhost:5173).

Use fictional test accounts and reports. Never commit `.env`, database files, uploaded images, passwords, tokens or private personal information. See the backend README for API and administrator setup details.
