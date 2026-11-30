# backend/analytics/student_analytics.py

"""
Utility functions for computing student‑level analytics for the AI‑Driven Digital Twin.
These functions are used by API routes and the AI report generation engine.
All calculations are performed using data from the SQLAlchemy models and pandas/NumPy.

The module deliberately avoids any side‑effects – it only reads the database and returns
plain Python data structures (dict, list).

Typical usage:
    from backend.analytics.student_analytics import compute_student_profile
    stats = compute_student_profile(student_id)
"""

import json
from collections import Counter

import pandas as pd
import numpy as np

from backend.models import (
    db,
    StudentProfile,
    StudentSkill,
    Project,
    Internship,
    Certification,
    Placement,
)


def _load_sgpa_series(sgpa_json: str) -> pd.Series:
    """Convert the stored SGPA JSON string into a pandas Series indexed by semester."""
    try:
        sgpa_dict = json.loads(sgpa_json) if sgpa_json else {}
        # Ensure keys are sortable (sem1, sem2 ...) – extract numeric part
        data = {int(k.replace('sem', '')): v for k, v in sgpa_dict.items() if k.startswith('sem')}
        if not data:
            return pd.Series(dtype=float)
        return pd.Series(data).sort_index()
    except Exception:
        return pd.Series(dtype=float)


def compute_student_profile(student_id: int) -> dict:
    """Return a comprehensive analytics dictionary for a single student.

    The result contains raw data, derived metrics and simple risk indicators.
    It is safe to serialise to JSON for API responses or for feeding into an LLM.
    """
    student = StudentProfile.query.get(student_id)
    if not student:
        raise ValueError(f"Student with id {student_id} not found")

    # Basic fields
    profile = student.to_dict()

    # Load related collections in bulk for efficiency
    skills = StudentSkill.query.filter_by(student_profile_id=student_id).all()
    projects = Project.query.filter_by(student_profile_id=student_id, verification_status='Approved').all()
    internships = Internship.query.filter_by(student_profile_id=student_id, verification_status='Approved').all()
    certifications = Certification.query.filter_by(student_profile_id=student_id, verification_status='Approved').all()
    placements = Placement.query.filter_by(student_profile_id=student_id, verification_status='Approved').all()

    # Convert to DataFrames for statistical calculations
    df_skills = pd.DataFrame([{'skill': s.skill_name, 'category': s.category, 'level': s.proficiency_level} for s in skills])
    df_projects = pd.DataFrame([{'title': p.title, 'technologies': p.technologies.split(',')} for p in projects])
    df_internships = pd.DataFrame([{'company': i.company_name, 'role': i.role, 'duration': i.duration_months} for i in internships])
    df_certs = pd.DataFrame([{'title': c.title, 'org': c.issuing_organization} for c in certifications])
    df_placements = pd.DataFrame([{'company': pl.company_name, 'role': pl.job_role, 'package': pl.package_lpa, 'year': pl.placement_year} for pl in placements])

    # SGPA trend analysis
    sgpa_series = _load_sgpa_series(student.sgpa_json)
    sgpa_trend = None
    if not sgpa_series.empty:
        # simple linear regression to detect upward/downward trend
        x = sgpa_series.index.values.reshape(-1, 1)
        y = sgpa_series.values
        if len(x) >= 2:
            # slope calculation using numpy polyfit (degree 1)
            slope, _ = np.polyfit(x.squeeze(), y, 1)
            sgpa_trend = 'Improving' if slope > 0.02 else ('Declining' if slope < -0.02 else 'Stable')

    # Attendance risk flag
    attendance_risk = 'Low' if student.attendance_pct >= 80 else ('Medium' if student.attendance_pct >= 70 else 'High')

    # Academic risk flag based on CGPA and attendance
    academic_risk = 'Low' if student.cgpa >= 8.0 and student.attendance_pct >= 80 else (
        'Medium' if student.cgpa >= 7.0 else 'High'
    )

    analytics = {
        'basic_profile': profile,
        'skill_counts': Counter(df_skills['category']) if not df_skills.empty else {},
        'total_skills': len(skills),
        'total_projects': len(projects),
        'total_internships': len(internships),
        'total_certifications': len(certifications),
        'total_placements': len(placements),
        'sgpa_history': sgpa_series.to_dict(),
        'sgpa_trend': sgpa_trend,
        'attendance_risk': attendance_risk,
        'academic_risk': academic_risk,
        'average_placement_package': float(df_placements['package'].mean()) if not df_placements.empty else None,
    }

    return analytics

# The module can be expanded with additional helper functions such as
# - risk_score(student_id) returning a numeric score used for prioritisation
# - skill_gap_analysis(student_id, required_skills) etc.
