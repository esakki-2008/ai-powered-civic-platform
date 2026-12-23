
# CivicSense AI – Database ER Diagram

This diagram represents the proposed PostgreSQL database structure.

```mermaid
erDiagram

    USERS {
        int user_id PK
        string full_name
        string email
        string password_hash
        string role
        datetime created_at
    }

    ISSUE_CATEGORIES {
        int category_id PK
        string category_name
        string description
    }

    CIVIC_ISSUES {
        int issue_id PK
        int user_id FK
        int category_id FK
        string title
        text description
        string address
        float latitude
        float longitude
        string status
        datetime created_at
    }

    ISSUE_IMAGES {
        int image_id PK
        int issue_id FK
        string image_url
        datetime uploaded_at
    }

    ISSUE_UPDATES {
        int update_id PK
        int issue_id FK
        int updated_by FK
        string old_status
        string new_status
        text remarks
        datetime updated_at
    }

    AI_ANALYSIS {
        int analysis_id PK
        int issue_id FK
        string predicted_category
        string priority_level
        int duplicate_issue_id FK
        text ai_summary
        float confidence_score
        datetime analyzed_at
    }

    USERS ||--o{ CIVIC_ISSUES : submits
    ISSUE_CATEGORIES ||--o{ CIVIC_ISSUES : categorizes
    CIVIC_ISSUES ||--o{ ISSUE_IMAGES : contains
    CIVIC_ISSUES ||--o{ ISSUE_UPDATES : tracks
    USERS ||--o{ ISSUE_UPDATES : performs
    CIVIC_ISSUES ||--o{ AI_ANALYSIS : receives
    CIVIC_ISSUES o|--o{ AI_ANALYSIS : duplicate_reference
```
