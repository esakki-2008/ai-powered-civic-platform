# CivicSense AI
## Milestone 1 — Research & Planning Report

### Project Information

| Field | Details |
|---|---|
| Project Title | AI-Powered Civic Issue Reporting and Intelligence Platform (CivicSense AI) |
| Institution | The S.I.A. College of Higher Education (Autonomous) |
| Program | OfEd Campus Program — Maharashtra Cohort |
| Reviewers | Ashwinkumar Naidu (Project Reviewer); OfEd Foundation (Program Reviewer) |
| Primary Research Area | Dombivli, Maharashtra |
| Additional Interview Location | Thane, Maharashtra |
| Milestone | 1 — Research & Planning |
| Current Status | Research and planning documentation prepared; implementation pending |

---

## 1. Executive Summary

CivicSense AI is a proposed AI-powered civic issue reporting and intelligence platform designed to help citizens report local civic problems and help administrators organise and review complaints more efficiently.

The project initially focuses on Dombivli and Kalyan-Dombivli, Maharashtra. The platform is planned as a responsive web application with separate interfaces for citizens and administrators.

During this milestone, I prepared the initial project scope, requirements, preliminary civic problem research, user research documentation, proposed system architecture, and database entity relationship diagram.

I also conducted preliminary informal interviews with three family members: two from Dombivli and one from Thane. The main civic concerns mentioned were water supply problems, potholes and damaged roads, and traffic problems.

The proposed AI capabilities include automatic civic issue classification, AI-assisted complaint priority recommendations, detection of potentially duplicate complaints, and AI-generated complaint summaries. These capabilities are planned features and have not yet been implemented or tested.

## 2. Problem Statement and Research Context

Citizens experience different civic problems in their local areas. These problems can affect daily activities, public safety, transportation, and quality of life.

The civic problems considered during this research include:

1. Water supply interruptions and related problems.
2. Damaged roads and potholes.
3. Traffic congestion and traffic-related difficulties.
4. Drainage problems and waterlogging.
5. Garbage accumulation and sanitation issues.
6. Non-functional streetlights.
7. Other local infrastructure problems.

Reporting and following up on these issues can involve multiple steps. A centralised platform could make it easier for citizens to submit structured complaints and track their progress.

CivicSense AI aims to explore how artificial intelligence can help organise incoming complaints, identify patterns, and provide useful information to administrators.

### 2.1 Primary Research — Family Interviews

As part of the initial user research, I conducted informal interviews with three family members to understand common civic problems experienced in their local areas.

#### Interview Details

| Parameter | Details |
|---|---|
| Number of participants | 3 |
| Participant group | Family members |
| Participants from Dombivli | 2 |
| Participants from Thane | 1 |
| Research method | Informal interviews |
| Research focus | Common local civic problems |

#### Key Findings

The participants highlighted three main civic concerns:

**1. Water Supply Problems**

Participants identified water supply as an important civic concern affecting everyday activities.

**2. Potholes and Damaged Roads**

Participants highlighted potholes and road conditions as problems that need attention.

**3. Traffic Problems**

Traffic-related difficulties were also mentioned as affecting daily travel.

#### Key Insights

- Water supply should be included as an important complaint category.
- Citizens should be able to report potholes and damaged roads with location details and photographs.
- Traffic-related problems should be considered during future platform development.
- Complaint submission should be simple and accessible.
- Location information can help administrators understand where problems are being reported.

#### Research Limitations

The interviews involved only three family members: two from Dombivli and one from Thane. These findings represent preliminary qualitative feedback and cannot be generalised to the entire population.

The interviews provide initial insights rather than statistically representative research. Further discussions with a wider range of citizens and relevant officials will be required to validate the findings.

No participant names or personal contact details are included in this report.

### 2.2 Secondary Research and Research Approach

The initial research and planning work also included:

- Identifying common civic issue categories.
- Exploring the potential needs of citizens and administrators.
- Preparing user research questions and hypotheses.
- Identifying opportunities for AI-assisted complaint processing.
- Considering privacy and data protection requirements.

The project research files are maintained in the research directory. Any external references included in the research notes should be checked for accuracy and publication date before being used as verified evidence.

## 3. Target Users

The platform is planned for two main user groups.

### A. Citizens

Citizens are expected to use CivicSense AI to:

- Register and log in.
- Submit civic complaints.
- Select or receive a suggested issue category.
- Provide complaint location details.
- Upload optional supporting images.
- Track the status of submitted complaints.

### B. Municipal Administrators

Administrators are expected to use the platform to:

- View and manage submitted complaints.
- Filter complaints by category and status.
- Review AI-generated category and priority suggestions.
- Identify potentially duplicate complaints.
- Read AI-generated complaint summaries.
- Update complaint status and provide remarks.
- View basic complaint statistics.

These user needs are initial assumptions and will be further validated through additional research.

## 4. Project Objectives and Scope

The main objective is to design and eventually develop a centralised civic complaint management platform with AI-assisted intelligence.

### Planned Features

1. User registration and authentication.
2. Civic complaint submission.
3. Location information and optional image attachment.
4. AI-assisted issue classification.
5. Priority recommendations.
6. Potential duplicate complaint detection.
7. AI-generated complaint summaries.
8. Administrator dashboard.
9. Complaint status updates.
10. Citizen complaint tracking.

### Initial Civic Issue Categories

- Water supply problems.
- Roads and potholes.
- Traffic-related problems.
- Drainage and waterlogging.
- Garbage and sanitation.
- Streetlights.
- Other civic issues.

These are proposed project categories, not an official KDMC classification system.

### Out of Scope for the Initial Version

- Direct integration with KDMC systems.
- Automatic assignment of municipal workers.
- AI-only approval or rejection of complaints.
- Emergency response services.
- Native Android and iOS applications.
- Payment processing.

AI-generated outputs will be treated as recommendations for human review rather than final administrative decisions.

## 5. Functional and Non-Functional Requirements

Detailed requirements are documented in the project requirements file.

### Functional Requirements

- User authentication and role management.
- Complaint submission and management.
- Issue category selection.
- Location and image information.
- AI-assisted classification.
- Priority recommendations.
- Duplicate complaint suggestions.
- Complaint summarisation.
- Administrator review and status updates.
- Citizen complaint tracking.

### Non-Functional Requirements

- Responsive and accessible interface.
- Secure authentication and role-based access.
- Protection of personal information.
- Reliable complaint storage.
- Maintainable backend architecture.
- Reasonable response times.
- Ability to support future growth.

## 6. Proposed System Architecture

The proposed system architecture is documented in:

- diagrams/system_architecture.mmd
- docs/system_architecture_preview.md
- screenshots/system_architecture.png

### Architecture Layers

**1. User Layer**

Citizens and municipal administrators access the platform through a web browser.

**2. Frontend Layer**

React and Vite are proposed for building the responsive citizen portal and administrator dashboard.

**3. Backend Layer**

FastAPI is proposed to handle API requests, authentication, input validation, complaint management, and communication with other services.

**4. AI Intelligence Layer**

This layer is planned to support issue classification, priority recommendations, duplicate detection, and complaint summarisation.

**5. Database Layer**

PostgreSQL is proposed for storing user information, complaints, categories, images, status updates, and AI analysis records.

### Proposed Technology Stack

| Component | Proposed Technology |
|---|---|
| Frontend | React + Vite |
| UI Styling | Tailwind CSS |
| Backend | Python + FastAPI |
| Database | PostgreSQL |
| API Communication | REST API |
| Development Environment | Visual Studio Code |
| AI Processing | Python-based AI components |

These are proposed technology choices. The application has not yet been implemented or deployed.

## 7. Proposed Database Design

The database entity relationship diagram is documented in:

- diagrams/database_er_diagram.mmd
- docs/database_er_diagram_preview.md
- screenshots/database_er_diagram.png

The proposed database contains six main entities.

### 1. users

Stores user account information and roles.

### 2. issue_categories

Stores available civic issue categories.

### 3. civic_issues

Stores complaint descriptions, categories, locations, and status information.

### 4. issue_images

Stores references to images attached to complaints.

### 5. issue_updates

Stores complaint status changes and administrator remarks.

### 6. ai_analysis

Stores AI-generated suggestions, classification results, summaries, confidence information, and potential duplicate references.

The ER diagram represents the proposed logical database structure. The database tables have not yet been created in a running application.

## 8. Project Documentation and Evidence

The project documentation and design files are available in the public GitHub repository:

https://github.com/esakki-2008/ai-powered-civic-platform

### Important Project Files

| File | Purpose |
|---|---|
| docs/project_scope.md | Project scope and objectives |
| docs/project_requirements.md | Functional and non-functional requirements |
| research/civic_problem_research.md | Preliminary civic problem research |
| research/user_research.md | User research questions and plan |
| diagrams/system_architecture.mmd | Proposed system architecture |
| diagrams/database_er_diagram.mmd | Proposed database ER diagram |
| screenshots/system_architecture.png | Architecture diagram screenshot |
| screenshots/database_er_diagram.png | Database diagram screenshot |

Both Mermaid diagrams were previewed in Visual Studio Code, and screenshots were saved in the project repository.

## 9. Testing and Feedback

At this milestone, the application itself has not been implemented or deployed.

The following activities have been completed:

- Preliminary interviews with three family members.
- Collection of initial feedback about water supply, potholes, and traffic problems.
- Previewing the system architecture diagram in Visual Studio Code.
- Previewing the database ER diagram in Visual Studio Code.
- Organising the research and planning documentation in GitHub.

The following activities are still pending:

- Functional application testing.
- Citizen usability testing with a working application.
- Municipal administrator testing.
- Validation of AI classification and duplicate detection.
- Testing with a larger group of participants.

The interviews provide preliminary qualitative feedback. Diagram previews confirm that the diagrams render correctly, not that the proposed application functions.

## 10. Key Learnings

During this research and planning milestone, I identified several important considerations:

1. **User Roles:** Citizens and administrators require different permissions and interfaces.
2. **Complaint Information:** Location, category, description, and supporting evidence are important for organising reports.
3. **Water Supply Issues:** Initial interviews highlighted water supply as an important civic concern.
4. **Road Conditions:** Potholes and damaged roads should be included in the reporting workflow.
5. **Traffic Problems:** Traffic-related complaints should be considered in future development.
6. **Human Oversight:** AI-generated priority and classification suggestions should be reviewed by administrators.
7. **Duplicate Detection:** Potential duplicates should be highlighted for review rather than automatically discarded.
8. **Research Validation:** Initial assumptions need to be checked through additional discussions with citizens and relevant staff.

## 11. Next Steps

The next development phase will focus on validating the research and beginning implementation.

1. Verify preliminary secondary research and its references.
2. Conduct additional discussions with citizens in the target area.
3. Interview relevant municipal or college staff where access and permission are available.
4. Document findings without exposing participants' personal information.
5. Update requirements based on validated feedback.
6. Refine the database design and create the PostgreSQL schema.
7. Start developing the React frontend and FastAPI backend.
8. Implement authentication and complaint submission first.
9. Add AI-assisted features after the core complaint workflow is working.
10. Test the application using fictional or explicitly consented data.

## 12. AI Usage Disclosure

**AI Tool Used:** ChatGPT by OpenAI.

AI assistance was used during this milestone for:

- Organising the project report.
- Drafting and structuring initial requirements.
- Exploring possible system architecture.
- Preparing initial database entity suggestions.
- Drafting and improving Mermaid diagram code.
- Reviewing the clarity of project documentation.

I reviewed the proposed project scope, technology choices, architecture, and database entities and organised the project files in Visual Studio Code and GitHub.

AI-generated suggestions are treated as drafts and will be validated during further research and development.

The three family interviews were conducted as part of my primary research. AI was used to help organise and present the findings in this report; it was not used to fabricate participant responses.

No application testing or implementation results have been fabricated or presented as completed work.

## 13. Current Milestone Status

| Activity | Status |
|---|---|
| Project scope | Prepared |
| Functional requirements | Prepared |
| Non-functional requirements | Prepared |
| Preliminary civic problem research | Prepared; further verification required |
| Three family interviews | Completed |
| Interview findings | Documented |
| User research plan | Prepared; further interviews pending |
| System architecture | Designed and previewed |
| Database ER diagram | Designed and previewed |
| GitHub repository | Created and project files uploaded |
| Application implementation | Not started |
| Application deployment | Not started |
| Application user testing | Not conducted |

## 14. Conclusion

Milestone 1 established the initial research and planning foundation for CivicSense AI.

The project scope, requirements, preliminary civic problem research, primary interview findings, proposed system architecture, and database design have been prepared and organised in a public GitHub repository.

The three preliminary interviews helped identify water supply, potholes, and traffic problems as civic concerns worth exploring further.

The next stage will focus on validating these findings through additional primary research, refining the requirements, and beginning implementation of the core complaint management workflow.

CivicSense AI aims to explore how AI-assisted civic complaint management can make reporting and administrative review more organised, accessible, and efficient.

---

### Privacy and Data Protection Note

During future research and testing, only fictional data or information explicitly shared with consent will be used. Personal information belonging to family members, citizens, classmates, or other participants will not be published without permission.
