CivicSense AI Frontend
======================

React + Vite interface for citizen registration/login, complaint submission, optional image attachment, complaint tracking and administrator status management.

Setup (Windows PowerShell)
--------------------------

    cd frontend
    npm install
    Copy-Item .env.example .env
    npm run dev

The backend must be running at the URL configured in VITE_API_URL (default http://127.0.0.1:8000). Open http://localhost:5173.

For a production build run: npm run build

The demo stores the access token in browser localStorage. This is acceptable for a local educational prototype only; production authentication should use a hardened session strategy and HTTPS.
