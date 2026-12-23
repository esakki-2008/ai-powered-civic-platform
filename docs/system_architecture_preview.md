# CivicSense AI – System Architecture

```mermaid
flowchart TB
    A[Citizens] --> B[Citizen Portal]
    C[Municipal Administrators] --> D[Admin Dashboard]

    subgraph FRONTEND[Frontend - React + Vite]
        B
        D
    end

    B --> E[REST API]
    D --> E

    subgraph BACKEND[Backend - FastAPI]
        E --> F[Authentication]
        E --> G[Complaint Management]
        G --> H[Input Validation]
    end

    subgraph AI[AI Intelligence Layer]
        I[Issue Classification]
        J[Priority Detection]
        K[Duplicate Detection]
        L[AI Summarization]
    end

    G --> I
    G --> J
    G --> K
    G --> L

    subgraph DATABASE[PostgreSQL Database]
        M[(CivicSense Database)]
        N[users]
        O[issue_categories]
        P[civic_issues]
        Q[issue_images]
        R[issue_updates]
        S[ai_analysis]
    end

    F --> M
    G --> M
    M --- N
    M --- O
    M --- P
    M --- Q
    M --- R
    M --- S