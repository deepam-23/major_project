import json
import re
from datetime import datetime, timezone
import requests
from flask import Blueprint, request, jsonify, current_app
from backend.models import (
    db, StudentProfile, FacultyProfile, Placement, Internship, Project,
    Certification, Achievement, Event, AIReport, UserRole, VerificationStatus
)
from backend.auth import require_role, log_audit
from backend.analytics.department_analytics import (
    build_department_snapshot,
    build_student_analytics,
)

ai_bp = Blueprint('ai', __name__, url_prefix='/api/ai')

def call_gemini_api(prompt_text: str, api_key: str):
    """Calls Google Gemini REST API if API key is present."""
    if not api_key:
        return None
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
        headers = {'Content-Type': 'application/json'}
        payload = {
            'contents': [{'parts': [{'text': prompt_text}]}]
        }
        res = requests.post(url, json=payload, headers=headers, timeout=15)
        if res.status_code == 200:
            res_data = res.json()
            return res_data['candidates'][0]['content']['parts'][0]['text']
    except Exception as e:
        print(f"Gemini API call exception: {e}")
    return None

@ai_bp.route('/student-report', methods=['POST'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def generate_student_report():
    data = request.get_json() or {}
    student_id = data.get('student_id')
    
    student = StudentProfile.query.get(student_id)
    if not student:
        return jsonify({'error': 'Student not found.'}), 404
        
    # Gather verified data
    user_name = student.user.full_name
    usn = student.usn
    sem = student.semester
    cgpa = student.cgpa
    att = student.attendance_pct
    skills_list = [
        skill.skill_name for skill in student.skills
        if skill.verification_status == VerificationStatus.APPROVED
    ]
    projects_list = [p.title for p in student.projects if p.verification_status == 'Approved']
    internships_list = [f"{i.company_name} ({i.role})" for i in student.internships if i.verification_status == 'Approved']
    certs_list = [f"{c.title} ({c.issuing_organization})" for c in student.certifications if c.verification_status == 'Approved']
    placements_list = [f"{p.company_name} ({p.package_lpa} LPA)" for p in student.placements if p.verification_status == 'Approved']
    
    # Calculate statistics & metrics
    readiness_score = min(100, int((cgpa * 7.5) + (len(skills_list) * 3) + (len(projects_list) * 5) + (len(internships_list) * 10) + (len(certs_list) * 4)))
    mentoring_priority = 'Low' if cgpa >= 8.0 and att >= 80 else ('Medium' if cgpa >= 7.0 else 'High')
    
    student_analytics = build_student_analytics(student)
    ai_analysis = {
        "overview": f"{user_name} is currently in Semester {sem}; this report uses verified records only.",
        "academic_analysis": (
            f"Recorded CGPA is {cgpa}/10.0 and recorded attendance is {att}%. "
            f"SGPA trend: {student_analytics['sgpa_trend']}."
        ),
        "technical_skill_analysis": (
            f"{len(skills_list)} verified skills, {len(projects_list)} verified projects, "
            f"{len(internships_list)} verified internships, and {len(certs_list)} verified certifications."
        ),
        "strengths": [
            f"Academic support status: {student_analytics['academic_support_status']}.",
            f"Portfolio includes {len(projects_list)} verified projects and {len(certs_list)} verified certifications.",
        ],
        "areas_for_improvement": [
            "Review the semester trend with the assigned faculty mentor."
            if student_analytics['sgpa_trend'] == 'Declining'
            else "Continue recording semester outcomes to strengthen trend analysis.",
            "Update verified skills and project records as new work is completed."
            if not projects_list
            else "Continue aligning project work with the target placement role.",
        ],
        "placement_readiness": "Heuristic indicator, not a validated prediction",
        "recommended_action_plan": [
            "Review this profile with the student and their faculty mentor.",
            "Agree on measurable academic and career preparation actions.",
            "Refresh the report after approved records change.",
        ],
        "analysis_source": "Local database rules; no student record sent to an external AI service.",
    }
        
    report_dict = {
        'verified_data': {
            'name': user_name,
            'usn': usn,
            'semester': sem,
            'cgpa': cgpa,
            'attendance_pct': att,
            'skills': skills_list,
            'projects': projects_list,
            'internships': internships_list,
            'certifications': certs_list,
            'placements': placements_list
        },
        'calculated_statistics': {
            'placement_readiness_score': readiness_score,
            'mentoring_priority': mentoring_priority,
            'readiness_score_type': 'Unvalidated heuristic; not a predictive model',
        },
        'ai_analysis': ai_analysis
    }
    
    # Cache report
    report = AIReport(
        report_type='STUDENT',
        target_id=student.id,
        target_name=user_name,
        report_content_json=json.dumps(report_dict),
        generated_by_user_id=request.current_user.id
    )
    db.session.add(report)
    db.session.commit()
    
    log_audit('Generate AI Report', f"Student {user_name}", "Generated AI Student Readiness Report", user=request.current_user)
    
    return jsonify({'success': True, 'report': report_dict})

@ai_bp.route('/department-report', methods=['POST'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def generate_department_report():
    snapshot = build_department_snapshot()
    metrics = snapshot['metrics']
    observations = []
    recommendations = []
    if metrics['avg_cgpa'] is not None:
        observations.append(
            f"The recorded average CGPA is {metrics['avg_cgpa']} across students with a recorded CGPA."
        )
    if metrics['average_attendance_pct'] is not None:
        observations.append(
            f"The recorded average attendance is {metrics['average_attendance_pct']}%."
        )
    if metrics['placement_pct'] is not None:
        observations.append(
            f"Verified placements cover {metrics['placed_final_year_students']} of "
            f"{metrics['final_year_students']} final-year students in the current records."
        )
    else:
        observations.append("Placement rate is unavailable because no final-year students are recorded.")
    if snapshot['early_support']['mentoring']:
        recommendations.append(
            "Review the students flagged by the academic-support rules and coordinate mentoring."
        )
    if snapshot['early_support']['attention']:
        recommendations.append(
            "Review students in the attention group and follow their next academic update."
        )
    if not recommendations:
        recommendations.append(
            "Continue updating verified academic, attendance, placement, and activity records."
        )

    report_dict = {
        'title': 'AIML Department Digital Twin Report',
        'reporting_period': 'Current database snapshot',
        'generated_at': datetime.now(timezone.utc).isoformat(),
        'department_overview': {
            'institution': 'Basaveshwar Engineering College, Bagalkote',
            'department': 'Artificial Intelligence & Machine Learning',
        },
        'actual_statistics': metrics,
        'charts': snapshot['analytics'],
        'observations': observations,
        'recommendations': recommendations,
        'synchronization': snapshot['synchronization'],
        'narrative_source': 'database-derived rules',
    }

    api_key = current_app.config.get('GEMINI_API_KEY', '')
    if api_key:
        prompt = (
            "Write concise qualitative observations about this AIML department snapshot. "
            "Use only the supplied facts. Do not write any digits or numerical claims. "
            "Return plain text only.\nVerified statistics:\n"
            + json.dumps(metrics, sort_keys=True)
        )
        narrative = call_gemini_api(prompt, api_key)
        if narrative and not re.search(r'\d', narrative):
            report_dict['observations'] = [narrative.strip()]
            report_dict['narrative_source'] = 'Gemini grounded in database statistics'

    report = AIReport(
        report_type='DEPARTMENT',
        target_id=None,
        target_name='AIML Department Executive Report',
        report_content_json=json.dumps(report_dict),
        generated_by_user_id=request.current_user.id
    )
    db.session.add(report)
    db.session.commit()
    
    log_audit('Generate AI Report', 'Department Executive Report', 'Generated AI Department Summary', user=request.current_user)
    
    return jsonify({'success': True, 'report': report_dict})


@ai_bp.route('/assistant', methods=['POST'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def ask_department_assistant():
    data = request.get_json() or {}
    question = (data.get('question') or '').strip()
    if not question:
        return jsonify({'error': 'A question is required.'}), 400

    text = question.lower()
    snapshot = build_department_snapshot()
    metrics = snapshot['metrics']
    facts = {}
    if 'placement' in text or 'placed' in text:
        facts = {
            'verified_placements': metrics['verified_placements'],
            'final_year_students': metrics['final_year_students'],
            'placed_final_year_students': metrics['placed_final_year_students'],
            'placement_rate_pct': metrics['placement_pct'],
            'average_package_lpa': metrics['average_package_lpa'],
        }
        answer = (
            f"Current records show {facts['placed_final_year_students']} verified placed "
            f"final-year students out of {facts['final_year_students']}; the calculated rate is "
            f"{facts['placement_rate_pct']}%."
            if facts['placement_rate_pct'] is not None
            else "A placement rate cannot be calculated because no final-year students are recorded."
        )
    elif 'faculty' in text or 'workload' in text or 'publication' in text:
        facts = {
            'total_faculty': metrics['total_faculty'],
            'subjects_handled': metrics['faculty_subjects_handled'],
            'average_subjects_per_faculty': metrics['average_subjects_per_faculty'],
            'publications_recorded': metrics['faculty_publications'],
        }
        answer = (
            f"The database contains {facts['total_faculty']} faculty profiles, "
            f"{facts['subjects_handled']} subject assignments and "
            f"{facts['publications_recorded']} recorded publications."
        )
    elif 'attendance' in text or 'support' in text or 'mentor' in text:
        facts = {
            'average_attendance_pct': metrics['average_attendance_pct'],
            'students_needing_mentoring': snapshot['early_support']['mentoring'],
            'students_needing_attention': snapshot['early_support']['attention'],
            'students_normal': snapshot['early_support']['normal'],
        }
        answer = (
            f"Average recorded attendance is {facts['average_attendance_pct']}%. "
            f"Academic-support rules flag {facts['students_needing_mentoring']} students for "
            f"mentoring and {facts['students_needing_attention']} for attention."
        )
    elif 'semester' in text or 'cgpa' in text or 'academic' in text or 'performance' in text:
        facts = {
            'average_cgpa': metrics['avg_cgpa'],
            'semester_performance': snapshot['analytics']['semester_performance'],
            'cgpa_distribution': snapshot['analytics']['cgpa_distribution'],
        }
        answer = (
            f"The recorded average CGPA is {facts['average_cgpa']}. "
            f"Semester-wise SGPA averages are included in the attached verified data."
        )
    elif 'event' in text or 'activit' in text or 'achievement' in text:
        facts = {
            'verified_events': metrics['total_events'],
            'verified_achievements': metrics['total_achievements'],
        }
        answer = (
            f"The database contains {facts['verified_events']} verified department events "
            f"and {facts['verified_achievements']} verified achievements."
        )
    elif 'student' in text or 'department' in text or 'how many' in text:
        facts = {
            'total_students': metrics['total_students'],
            'final_year_students': metrics['final_year_students'],
            'total_faculty': metrics['total_faculty'],
            'total_projects': metrics['total_projects'],
        }
        answer = (
            f"The current department snapshot contains {facts['total_students']} students, "
            f"{facts['total_faculty']} faculty and {facts['total_projects']} verified projects; "
            f"{facts['final_year_students']} students are in the final year."
        )
    else:
        answer = (
            "I can answer questions about students, semester performance, attendance, "
            "placements, faculty workload, events, and department activity using current records."
        )

    return jsonify({
        'success': True,
        'answer': answer,
        'verified_data': facts,
        'source': 'current database snapshot',
        'synchronization': snapshot['synchronization'],
    })
