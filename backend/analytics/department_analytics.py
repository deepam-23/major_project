import json
import re
from collections import Counter
from datetime import datetime, timezone

from backend.models import (
    Achievement,
    AlumniProfile,
    Certification,
    Event,
    FacultyProfile,
    Internship,
    Placement,
    Project,
    StudentProfile,
    StudentSkill,
    User,
    VerificationStatus,
)


def _json_value(raw, fallback):
    try:
        return json.loads(raw) if raw else fallback
    except (TypeError, ValueError):
        return fallback


def _sgpa_history(raw):
    history = _json_value(raw, {})
    if not isinstance(history, dict):
        return {}

    parsed = {}
    for key, value in history.items():
        match = re.search(r"\d+", str(key))
        if not match:
            continue
        try:
            score = float(value)
        except (TypeError, ValueError):
            continue
        if 0 <= score <= 10:
            parsed[int(match.group())] = score
    return dict(sorted(parsed.items()))


def _mean(values):
    return round(sum(values) / len(values), 2) if values else None


def build_student_analytics(student):
    history = _sgpa_history(student.sgpa_json)
    trend = "Insufficient history"
    if len(history) >= 2:
        values = list(history.values())
        trend = "Improving" if values[-1] > values[0] else (
            "Declining" if values[-1] < values[0] else "Stable"
        )

    approved_projects = [
        project for project in student.projects
        if project.verification_status == VerificationStatus.APPROVED
    ]
    approved_internships = [
        internship for internship in student.internships
        if internship.verification_status == VerificationStatus.APPROVED
    ]
    approved_certifications = [
        certification for certification in student.certifications
        if certification.verification_status == VerificationStatus.APPROVED
    ]
    approved_placements = [
        placement for placement in student.placements
        if placement.verification_status == VerificationStatus.APPROVED
    ]
    risk = "High" if student.cgpa < 6.5 or student.attendance_pct < 75 else (
        "Needs attention" if student.cgpa < 7.5 or student.attendance_pct < 80 else "Normal"
    )

    return {
        "sgpa_history": {str(semester): score for semester, score in history.items()},
        "sgpa_trend": trend,
        "academic_support_status": risk,
        "attendance_status": "Below 75%" if student.attendance_pct < 75 else "On track",
        "verified_projects": len(approved_projects),
        "verified_internships": len(approved_internships),
        "verified_certifications": len(approved_certifications),
        "verified_placements": len(approved_placements),
        "skill_categories": dict(Counter(
            skill.category for skill in student.skills
            if skill.verification_status == VerificationStatus.APPROVED
        )),
    }


def build_department_snapshot():
    students = StudentProfile.query.all()
    faculty = FacultyProfile.query.all()
    final_year_students = [student for student in students if student.semester >= 7]
    verified_placements = Placement.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).all()
    final_year_ids = {student.id for student in final_year_students}
    placed_final_year_ids = {
        placement.student_profile_id for placement in verified_placements
        if placement.student_profile_id in final_year_ids
    }
    verified_internships = Internship.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).all()
    verified_projects = Project.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).count()
    verified_events = Event.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).count()
    verified_achievements = Achievement.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).count()
    verified_certifications = Certification.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).count()

    cgpas = [student.cgpa for student in students if student.cgpa and student.cgpa > 0]
    attendance = [
        student.attendance_pct for student in students
        if student.attendance_pct is not None
    ]
    semesters = Counter(student.semester for student in students)
    years = Counter((student.semester + 1) // 2 for student in students)
    sgpa_by_semester = {}
    for student in students:
        for semester, score in _sgpa_history(student.sgpa_json).items():
            sgpa_by_semester.setdefault(semester, []).append(score)

    cgpa_distribution = [
        {"range": "9.0 - 10.0", "count": sum(1 for value in cgpas if value >= 9.0)},
        {"range": "8.0 - 8.9", "count": sum(1 for value in cgpas if 8.0 <= value < 9.0)},
        {"range": "7.0 - 7.9", "count": sum(1 for value in cgpas if 7.0 <= value < 8.0)},
        {"range": "Below 7.0", "count": sum(1 for value in cgpas if value < 7.0)},
    ]
    package_distribution = [
        {"range": "> 12 LPA", "count": sum(1 for item in verified_placements if item.package_lpa > 12)},
        {"range": "8 - 12 LPA", "count": sum(1 for item in verified_placements if 8 <= item.package_lpa <= 12)},
        {"range": "5 - 8 LPA", "count": sum(1 for item in verified_placements if 5 <= item.package_lpa < 8)},
        {"range": "< 5 LPA", "count": sum(1 for item in verified_placements if item.package_lpa < 5)},
    ]

    support_counts = Counter()
    for student in students:
        if student.cgpa < 6.5 or student.attendance_pct < 75:
            support_counts["mentoring"] += 1
        elif student.cgpa < 7.5 or student.attendance_pct < 80:
            support_counts["attention"] += 1
        else:
            support_counts["normal"] += 1

    subjects_per_faculty = []
    publication_count = 0
    for profile in faculty:
        subjects = _json_value(profile.subjects_handled_json, [])
        publications = _json_value(profile.publications_json, [])
        if isinstance(subjects, list):
            subjects_per_faculty.append(len(subjects))
        if isinstance(publications, list):
            publication_count += len(publications)

    student_completion = [student.completion_pct for student in students]
    faculty_completion = [profile.completion_pct for profile in faculty]
    alumni_completion = [
        profile.completion_pct for profile in AlumniProfile.query.all()
    ]
    average_package = _mean([item.package_lpa for item in verified_placements])
    total_students = len(students)
    total_final_year = len(final_year_students)
    placement_rate = (
        round(len(placed_final_year_ids) / total_final_year * 100, 1)
        if total_final_year else None
    )
    placed_student_ids = {item.student_profile_id for item in verified_placements}
    internship_student_ids = {item.student_profile_id for item in verified_internships}
    average_attendance = _mean(attendance)

    return {
        "metrics": {
            "total_students": total_students,
            "total_faculty": len(faculty),
            "total_alumni": AlumniProfile.query.count(),
            "total_active_users": User.query.filter_by(is_active=True).count(),
            "placement_pct": placement_rate,
            "placed_final_year_students": len(placed_final_year_ids),
            "final_year_students": total_final_year,
            "verified_placements": len(verified_placements),
            "average_package_lpa": average_package,
            "highest_package_lpa": max((item.package_lpa for item in verified_placements), default=None),
            "internship_pct": round(len(internship_student_ids) / total_students * 100, 1)
            if total_students else None,
            "avg_cgpa": _mean(cgpas),
            "average_attendance_pct": average_attendance,
            "total_projects": verified_projects,
            "total_certifications": verified_certifications,
            "total_achievements": verified_achievements,
            "total_events": verified_events,
            "faculty_publications": publication_count,
            "faculty_subjects_handled": sum(subjects_per_faculty),
            "average_subjects_per_faculty": _mean(subjects_per_faculty),
        },
        "profile_completions": {
            "student": _mean(student_completion),
            "faculty": _mean(faculty_completion),
            "alumni": _mean(alumni_completion),
        },
        "early_support": {
            "normal": support_counts["normal"],
            "attention": support_counts["attention"],
            "mentoring": support_counts["mentoring"],
        },
        "analytics": {
            "semester_distribution": [
                {"semester": f"{semester}th Sem", "count": count}
                for semester, count in sorted(semesters.items())
            ],
            "year_distribution": [
                {"year": f"Year {year}", "count": count}
                for year, count in sorted(years.items())
            ],
            "semester_performance": [
                {
                    "semester": semester,
                    "average_sgpa": _mean(scores),
                    "students_with_record": len(scores),
                }
                for semester, scores in sorted(sgpa_by_semester.items())
            ],
            "cgpa_distribution": cgpa_distribution,
            "package_distribution": package_distribution,
            "attendance_distribution": [
                {"range": "Below 75%", "count": sum(value < 75 for value in attendance)},
                {"range": "75 - 79.9%", "count": sum(75 <= value < 80 for value in attendance)},
                {"range": "80 - 89.9%", "count": sum(80 <= value < 90 for value in attendance)},
                {"range": "90% and above", "count": sum(value >= 90 for value in attendance)},
            ],
            "attendance_average": average_attendance,
        },
        "pending_breakdown": {
            "students": StudentProfile.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
            "faculty": FacultyProfile.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
            "alumni": AlumniProfile.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
            "placements": Placement.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
            "internships": Internship.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
            "events": Event.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
            "achievements": Achievement.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count(),
        },
        "total_placed_students": len(placed_student_ids),
        "synchronization": {
            "status": "live",
            "last_synchronized_at": datetime.now(timezone.utc).isoformat(),
            "source": "current database snapshot",
        },
    }
