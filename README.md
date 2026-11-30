# DEPARTMENT OF ARTIFICIAL INTELLIGENCE & MACHINE LEARNING (AIML)
### Basaveshwar Engineering College, Bagalkote
*(An Autonomous College Affiliated to VTU, Belagavi | Approved by AICTE | Accredited by NAAC with 'A' Grade)*

Unified Digital Twin platform for all public and authenticated systems of the **Artificial Intelligence & Machine Learning (AIML) Department** at **Basaveshwar Engineering College (BEC), Bagalkote**.

## Digital Twin Platform

The startup screen uses the department's animated neon data-chamber artwork with cinematic zoom, scan, and lighting effects, plus a spoken department introduction. Narration prefers an available male-sounding English system voice, runs at a moderately faster pace, and highlights each of eight department components as it is described. If browser autoplay is blocked, visitors can start it with **Play Male Voiceover** or continue with **Skip Intro**. Speech uses the browser's built-in Web Speech API without sending narration text to an external service. The twin then opens the single blue/cyan control room; there is no separate department-section navigation bar. All existing department content (profile, faculty, academics, infrastructure, placements, research, governance, association, and gallery) is available as clickable systems within the twin.

- Interactive animated SVG schematic for department spaces; clicking a zone opens its data system.
- Live student/faculty/academic/attendance/placement/research/event summaries and clickable Chart.js graphs.
- HOD, Faculty, Student, Alumni, and Association workspaces open from the twin's operations access and retain role-specific permissions.
- Public metrics contain aggregates only. Student names, USNs, academic details, and placement records are not included in public dashboard APIs.
- HOD/Faculty placement analytics provide batch and candidate/company filters, package trends, CSV/PDF exports, editable outcome tracking, and manual offer-verification states. Candidate-level placement data is role protected.
- The homepage placement report remains aggregate-only for public users. HOD/Faculty can opt into a separate protected PDF combining every consolidated outcome row and database placement record, with source and verification labels plus official published placement rates. The official page publishes rates and highlight photos, not a candidate-level placement list.
- The public dashboard refreshes its current database snapshot every 45 seconds and has a manual sync action.
- HOD and Faculty can use protected operational analytics, department reports, PDFs, and the database-backed Digital Twin Assistant.
- Student-level reports are generated locally from authorized records. Student records are not sent to an external LLM. Department narrative generation, when Gemini is configured, receives aggregate statistics only.
- Academic support and readiness indicators are transparent rule-based calculations, not validated predictive models. No prediction accuracy is claimed.

The intro animation is rendered from supplied artwork, not recorded campus footage. The spatial drawing is an interactive schematic, not a surveyed/3D campus model or a live sensor feed. Faculty workload currently reflects subjects recorded in faculty profiles; update those profile records to improve that aggregate. Historical report content, timetable and room-level telemetry, and additional department activity records will populate as those data are entered and verified.

### Existing project analysis

- **Frontend:** Flask-served HTML, vanilla JavaScript SPA, Tailwind utility classes, and Chart.js.
- **Backend:** Python 3.12, Flask, Flask-SQLAlchemy, JWT role checks, and ReportLab PDF output.
- **Database:** SQLite by default, with SQLAlchemy models for students, faculty, skills, projects, internships, certifications, placements, events, and reports.
- **Roles:** HOD, Faculty, Student, Alumni, and AIML Association Coordinator. Student details and management APIs require authentication; HOD/Faculty-only actions are role checked.
- **Data sync:** APIs compute summaries from the current database; client-side polling refreshes the public dashboard. This is snapshot polling rather than a WebSocket feed.
- **Data caveat:** Existing official page copy and some narrative content remain editorial content. Department metrics in the twin dashboard and reports are calculated from the database, not those static page values.
- **Placement data caveat:** The consolidated 2024–2027 placement list is supplied report data and is not independently verified against offer letters. Public pages show only aggregates; HOD/Faculty can filter the underlying records and maintain tracking statuses.
- **Official placement page:** The Digital Twin includes the published AIML placement rates for 2023–2025 (98.24%, 82.08%, and 88.88%) and three top-placement photos linked from the department's original media host. These historical figures are clearly separated from database-derived placement analytics. The official placements page did not list downloadable PDFs when checked; the source page remains linked for current information and any added documents.
- **Display theme:** Use the header theme button to switch between the navy/slate dark theme and the light slate theme. The preference is saved in the browser.

---

## Key Features

1. **Unified Digital Twin Control Room**
   - Department profile, faculty, research, placements, infrastructure, syllabus (NEP scheme), PEOs/PSOs/POs/WKs, Board of Studies (BoS), AIML Association, and gallery are opened as connected, clickable twin systems rather than separate website navigation tabs.

2. **Role-Based Twin Operations**
   - HOD, Faculty, Student, Alumni, and AIML Association workflows open from the same Digital Twin shell, with secure authentication and role-specific access.

3. **Database-Backed Twin Systems**
   - Aggregate departmental metrics, clickable interactive charts, operational reports, approval workflows, and approved public APIs. The public twin refreshes its database snapshot every 45 seconds.

4. **Self-Service Verified Upload Center**
   - Students, faculty, and alumni maintain their own profiles, projects, internships, certifications, and career outcomes with multi-stage approval workflow (`Draft` ➔ `Submitted` ➔ `Under Review` ➔ `Approved` / `Correction Required`).

5. **Early Student Support System**
   - Mentoring risk indicators computed automatically from performance & attendance:
     - 🟢 **Normal**: CGPA $\ge$ 7.5 & Attendance $\ge$ 80%
     - 🟡 **Needs Attention**: CGPA 6.5 – 7.5 or limited project repository
     - 🔴 **Requires Mentoring**: CGPA < 6.5 or Attendance < 75%

6. **1-Click Online Class System**
   - WebRTC video meeting links (`https://meet.jit.si/...`), instant notifications, and real-time attendance tracking.

7. **GenAI Report Studio & PDF Exports**
   - Automated readiness reports and official PDF exports powered by Google Gemini API with local statistical fallback engine.
   - The homepage topic report builder generates downloadable, color-styled PDFs for department overview, academics, placements, faculty, research, events, and aggregate student-support indicators. Public reports include topic-specific charts and exclude individual student records; candidate-level placement reports require HOD/Faculty authorization.

8. **Digital Document Center & Immutable Audit Logs**
   - Secure file repository with timestamped audit logging for all mutations.

9. **Official AIML Information Explorer**
   - Department overview includes source-linked quick facts and a 2025–26 achievements timeline for the reported Palo Alto Networks placement, Springer research, NAIN 2.0 startup funding, and City Union Bank research grant. Existing accreditation figures are identified separately for confirmation against current college publications.
   - Academics includes a searchable PEO/PSO/PO explorer and the published NEP scheme details. Course-to-outcome mappings are not invented where the official department page does not publish them.
   - Faculty profiles are searchable by name and expertise, with official faculty and IRINS links. Research highlights link back to the official department pages.
   - Official 2025–26 faculty and student achievement PDFs are available from the research document library; department facts link to the [official AIML website](https://becbgk.edu/departments/ug/ai-and-ml).

10. **Cinematic narrated startup**
   - Animated department intro, browser-based spoken welcome, male-sounding voice preference, replay/skip controls, and an autoplay-blocked fallback.

11. **Campus engagement workflows**
   - Student projects enter the public showcase only after explicit opt-in and staff approval; student names are hidden unless separately consented.
   - Approved events support student registration and an in-app view of registered events and opportunity deadlines within seven days.
   - Approved, opt-in alumni mentors can receive private mentorship requests; students do not see alumni contact details.
   - Alumni contact details, USNs, and verification documents are not public; full alumni records are restricted to the owner and authorized HOD/Faculty accounts.
   - Course outcomes map to POs and attainment records require HOD review before they appear in aggregate reporting.
   - Department staff can create lab resources; authenticated students and staff can request time slots, with overlap checks and staff approval.
   - Student support requests are visible only to the student and authorized HOD/Faculty accounts.

12. **Production-readiness safeguards**
   - Inactive accounts are denied role-protected routes. Development secrets are marked as local-only, debug mode defaults off, cross-origin access is disabled unless explicitly allow-listed, and production requires database and secret-key environment variables.
   - Security response headers are enabled; HSTS is sent only in production.
   - SQLite can be backed up with `python -m backend.backup_database`. PostgreSQL deployments should use provider-managed backups or `pg_dump`; backup files contain sensitive records and must be stored securely.
   - These configuration checks do not replace a production WSGI server; do not expose Flask's built-in development server to the public internet.

---

## Official Faculty & Demo Test Accounts

| Role | Email Address | Password | Name / Description |
|---|---|---|---|
| **HOD** | `hod.aiml@becbgk.edu` | `Password123` | **Dr. Bharati M. Reshmi** (Associate Professor & Head) |
| **Faculty (PI Research)** | `vishwanath.aiml@becbgk.edu` | `Password123` | **Dr. Vishwanath C. Kagawade** (Associate Professor & PI CUB Grant) |
| **Faculty (Assistant Prof)** | `jayasheela.aiml@becbgk.edu` | `Password123` | **Prof. Jayasheela D. Kallaganiger** (Assistant Professor) |
| **Student** | Register a local demo account | Chosen during registration | Student profile data is private and not listed here |
| **Alumni** | `aditya.alumni@becbgk.edu` | `Password123` | **Aditya Hegde** (Batch 2019-2023, ML Engineer @ Google Cloud India) |
| **Association Coordinator** | `association.aiml@becbgk.edu` | `Password123` | **AIML Association Lead** (Workshops & Hackathons) |

---

## Technology Stack

- **Backend**: Python 3.12, Flask, Flask-SQLAlchemy, Flask-CORS, PyJWT, Bcrypt, ReportLab (PDF Generation), Requests.
- **Frontend**: Single Page Application (SPA), HTML5, Tailwind CSS, Lucide / FontAwesome, Chart.js, Jitsi External WebRTC API.
- **Database**: Relational Database with SQLAlchemy ORM (`aiml_digital_twin.db`).
- **AI Integration**: Google Gemini API integration with local statistical report engine fallback.

---

## Quick Start & Setup Instructions

### 1. Database Initialization & Seeding
To initialize the database with bundled local demonstration records:
```bash
python seed_data.py
```
> **Warning:** `seed_data.py` clears and recreates all tables in the configured database. Back up any database you want to keep before running it. The bundled records are for local demonstration/testing; replace or verify them before using this system with real departmental records.

### 2. Run the Department Server
```bash
python backend/app.py
```
The application will start at: `http://localhost:5000`

### 3. Run Automated Test Suite
```bash
python test_app.py
```
Tests use an isolated in-memory SQLite database and do not clear the configured project database.

### Production configuration
Set `APP_ENV=production`, `DATABASE_URL`, and independent random `SECRET_KEY` and `JWT_SECRET_KEY` values of at least 32 characters. Set `CORS_ORIGINS` only when a separate trusted frontend origin needs API access (comma-separated exact origins); same-origin deployment needs no CORS allow-list. Keep `APP_DEBUG` unset or false, terminate HTTPS at the hosting platform, and configure platform-managed database backups for PostgreSQL. Do not deploy the bundled demonstration accounts or sample records to a public service.

Password recovery sends a one-time code to the account's email inbox (which can be opened on a phone). Copy `.env.example` to `.env`, set the mail sender address and credentials, and restart the app. For Gmail, use a Google App Password rather than your account password. The `.env` file is git-ignored; never commit or share it. Recovery codes expire after 15 minutes, are stored as keyed hashes, and are limited to five guesses. SMS delivery is not configured. Public registration is available for students and alumni; faculty, HOD, and association coordinator accounts must be provisioned by an administrator.
