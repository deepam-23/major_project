# DEPARTMENT OF ARTIFICIAL INTELLIGENCE & MACHINE LEARNING (AIML)
### Basaveshwar Engineering College, Bagalkote
*(An Autonomous College Affiliated to VTU, Belagavi | Approved by AICTE | Accredited by NAAC with 'A' Grade)*

Official website and digital twin management system built specifically for the **Artificial Intelligence & Machine Learning (AIML) Department** at **Basaveshwar Engineering College (BEC), Bagalkote**.

---

## Key Features

1. **Official Public Website & Department Portal**
   - Complete official website presentation with department overview, official faculty profiles, research grants, placement highlights, infrastructure, syllabus (NEP scheme), PEOs/PSOs/POs/WKs, Board of Studies (BoS) governance, and AIML Association activities.

2. **Multi-Role Internal Operational Twin**
   - Integrated internal management for **HOD**, **Faculty**, **Student**, **Alumni**, and **AIML Association Coordinator** with secure authentication.

3. **HOD Command Center & Verified Data APIs (`/api/public/*`)**
   - Real-time departmental metrics cards, pending verification queue, placement package breakdown, and live class counters. Exposes approved public APIs for college integration.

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

8. **Digital Document Center & Immutable Audit Logs**
   - Secure file repository with timestamped audit logging for all mutations.

---

## Official Faculty & Demo Test Accounts

| Role | Email Address | Password | Name / Description |
|---|---|---|---|
| **HOD** | `hod.aiml@becbgk.edu` | `Password123` | **Dr. Bharati M. Reshmi** (Associate Professor & Head) |
| **Faculty (PI Research)** | `vishwanath.aiml@becbgk.edu` | `Password123` | **Dr. Vishwanath C. Kagawade** (Associate Professor & PI CUB Grant) |
| **Faculty (Assistant Prof)** | `jayasheela.aiml@becbgk.edu` | `Password123` | **Prof. Jayasheela D. Kallaganiger** (Assistant Professor) |
| **Student (Placed @ Palo Alto)** | `2ba22ai055@becbgk.edu` | `Password123` | **Mr. Suryaditya** (7th Sem A, CGPA: 9.25, Placed at Palo Alto Networks - ₹37 LPA) |
| **Student (Placed @ Bosch)** | `2ba22ai042@becbgk.edu` | `Password123` | **Rahul Sharma** (7th Sem A, CGPA: 8.92, Placed at Bosch Global Software) |
| **Student (Mentoring Required)** | `2ba23ai018@becbgk.edu` | `Password123` | **Vijay Kumar** (5th Sem B, CGPA: 6.10, Low Attendance: 71.5%) |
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
To populate the database with official records for Basaveshwar Engineering College:
```bash
python seed_data.py
```

### 2. Run the Department Server
```bash
python backend/app.py
```
The application will start at: `http://localhost:5000`

### 3. Run Automated Test Suite
```bash
python test_app.py
```
