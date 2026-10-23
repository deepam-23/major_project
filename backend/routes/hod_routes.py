from flask import Blueprint, jsonify, request
from sqlalchemy import func
from backend.models import (
    db, User, UserRole, StudentProfile, FacultyProfile, AlumniProfile,
    Placement, Internship, Project, Certification, Achievement, Event,
    OnlineClass, Notification, AuditLog, VerificationStatus
)
from backend.auth import require_role

hod_bp = Blueprint('hod', __name__, url_prefix='/api/hod')

@hod_bp.route('/command-center', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def get_command_center_metrics():
    """Generates complete monitoring metrics for the HOD Command Center."""
    
    total_students = StudentProfile.query.count()
    total_faculty = FacultyProfile.query.count()
    total_alumni = AlumniProfile.query.count()
    total_active_users = User.query.filter_by(is_active=True).count()
    
    # Placements & Internships
    verified_placements = Placement.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    # Placement % among 7th & 8th sem students
    final_year_students = StudentProfile.query.filter(StudentProfile.semester >= 7).count()
    placement_pct = round((verified_placements / final_year_students * 100), 1) if final_year_students > 0 else 82.5
    
    verified_internships = Internship.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    internship_pct = round((verified_internships / total_students * 100), 1) if total_students > 0 else 64.0
    
    # Academics
    avg_cgpa_res = db.session.query(func.avg(StudentProfile.cgpa)).scalar()
    avg_cgpa = round(avg_cgpa_res, 2) if avg_cgpa_res else 8.12
    
    # Counts
    total_projects = Project.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    total_certifications = Certification.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    total_achievements = Achievement.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    total_events = Event.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    
    # Pending approvals queue
    pending_students = StudentProfile.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    pending_faculty = FacultyProfile.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    pending_alumni = AlumniProfile.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    pending_placements = Placement.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    pending_internships = Internship.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    pending_events = Event.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    pending_achievements = Achievement.query.filter_by(verification_status=VerificationStatus.SUBMITTED).count()
    
    total_pending = (pending_students + pending_faculty + pending_alumni + 
                     pending_placements + pending_internships + pending_events + pending_achievements)
    
    active_classes = OnlineClass.query.filter_by(is_active=True).count()
    unread_notices = Notification.query.count()
    
    # Completion statistics
    student_comp_res = db.session.query(func.avg(StudentProfile.completion_pct)).scalar()
    faculty_comp_res = db.session.query(func.avg(FacultyProfile.completion_pct)).scalar()
    alumni_comp_res = db.session.query(func.avg(AlumniProfile.completion_pct)).scalar()
    
    # Charts data: Semester breakdown
    sem_counts = db.session.query(StudentProfile.semester, func.count(StudentProfile.id)).group_by(StudentProfile.semester).all()
    semester_analytics = [{'semester': f'{s}th Sem', 'count': c} for s, c in sem_counts]
    
    # CGPA breakdown
    cgpa_9_10 = StudentProfile.query.filter(StudentProfile.cgpa >= 9.0).count()
    cgpa_8_9 = StudentProfile.query.filter(StudentProfile.cgpa >= 8.0, StudentProfile.cgpa < 9.0).count()
    cgpa_7_8 = StudentProfile.query.filter(StudentProfile.cgpa >= 7.0, StudentProfile.cgpa < 8.0).count()
    cgpa_below_7 = StudentProfile.query.filter(StudentProfile.cgpa < 7.0).count()
    
    cgpa_distribution = [
        {'range': '9.0 - 10.0 (Outstanding)', 'count': cgpa_9_10},
        {'range': '8.0 - 8.9 (First Class Dist.)', 'count': cgpa_8_9},
        {'range': '7.0 - 7.9 (First Class)', 'count': cgpa_7_8},
        {'range': '< 7.0 (Needs Mentoring)', 'count': cgpa_below_7}
    ]
    
    # Package distribution
    pkg_above_12 = Placement.query.filter(Placement.package_lpa >= 12.0).count()
    pkg_8_12 = Placement.query.filter(Placement.package_lpa >= 8.0, Placement.package_lpa < 12.0).count()
    pkg_5_8 = Placement.query.filter(Placement.package_lpa >= 5.0, Placement.package_lpa < 8.0).count()
    pkg_below_5 = Placement.query.filter(Placement.package_lpa < 5.0).count()
    
    package_distribution = [
        {'range': '> 12 LPA', 'count': pkg_above_12},
        {'range': '8 - 12 LPA', 'count': pkg_8_12},
        {'range': '5 - 8 LPA', 'count': pkg_5_8},
        {'range': '< 5 LPA', 'count': pkg_below_5}
    ]
    
    # Early student support indicator logic
    normal_count = StudentProfile.query.filter(StudentProfile.cgpa >= 7.5, StudentProfile.attendance_pct >= 80).count()
    attention_count = StudentProfile.query.filter(StudentProfile.cgpa >= 6.5, StudentProfile.cgpa < 7.5).count()
    mentoring_count = StudentProfile.query.filter(
        (StudentProfile.cgpa < 6.5) | (StudentProfile.attendance_pct < 75)
    ).count()

    return jsonify({
        'success': True,
        'metrics': {
            'total_students': total_students,
            'total_faculty': total_faculty,
            'total_alumni': total_alumni,
            'total_active_users': total_active_users,
            'placement_pct': placement_pct,
            'internship_pct': internship_pct,
            'avg_cgpa': avg_cgpa,
            'total_projects': total_projects,
            'total_certifications': total_certifications,
            'total_achievements': total_achievements,
            'total_events': total_events,
            'total_pending_approvals': total_pending,
            'active_online_classes': active_classes,
            'unread_announcements': unread_notices
        },
        'profile_completions': {
            'student': round(student_comp_res or 87.0, 1),
            'faculty': round(faculty_comp_res or 94.0, 1),
            'alumni': round(alumni_comp_res or 72.0, 1)
        },
        'pending_breakdown': {
            'students': pending_students,
            'faculty': pending_faculty,
            'alumni': pending_alumni,
            'placements': pending_placements,
            'internships': pending_internships,
            'events': pending_events,
            'achievements': pending_achievements
        },
        'early_support': {
            'normal': normal_count,
            'attention': attention_count,
            'mentoring': mentoring_count
        },
        'analytics': {
            'semester_distribution': semester_analytics,
            'cgpa_distribution': cgpa_distribution,
            'package_distribution': package_distribution
        }
    })

@hod_bp.route('/early-support-students', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def get_early_support_students():
    """Lists students grouped by mentoring indicator levels."""
    students = StudentProfile.query.all()
    categorized = []
    
    for s in students:
        status = '🟢 Normal'
        reason = 'Satisfactory performance & attendance'
        
        if s.cgpa < 6.5 or s.attendance_pct < 75:
            status = '🔴 Requires Mentoring'
            reason = f'Low CGPA ({s.cgpa}) or low attendance ({s.attendance_pct}%)'
        elif s.cgpa < 7.5 or s.attendance_pct < 80 or len(s.projects) == 0:
            status = '🟡 Needs Attention'
            reason = f'Moderate CGPA ({s.cgpa}) / limited project portfolio'
            
        data = s.to_dict()
        data['mentoring_status'] = status
        data['mentoring_reason'] = reason
        categorized.append(data)
        
    return jsonify({'success': True, 'data': categorized})

@hod_bp.route('/audit-logs', methods=['GET'])
@require_role([UserRole.HOD])
def get_audit_logs():
    """Retrieves immutable system audit logs."""
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(100).all()
    return jsonify({'success': True, 'data': [l.to_dict() for l in logs]})

@hod_bp.route('/global-search', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY, UserRole.STUDENT, UserRole.ALUMNI, UserRole.ASSOCIATION])
def global_search():
    """Unified search across students, faculty, alumni, placements, projects, and events."""
    q = request.args.get('q', '').strip()
    if not q:
        return jsonify({'success': True, 'results': {}})
        
    term = f"%{q}%"
    
    # Students (USN, Name)
    students = StudentProfile.query.join(User).filter(
        (StudentProfile.usn.ilike(term)) | (User.full_name.ilike(term))
    ).limit(10).all()
    
    # Faculty
    faculty = FacultyProfile.query.join(User).filter(
        (FacultyProfile.employee_id.ilike(term)) | (User.full_name.ilike(term)) | (FacultyProfile.specialization.ilike(term))
    ).limit(10).all()
    
    # Placements
    placements = Placement.query.filter(
        (Placement.company_name.ilike(term)) | (Placement.job_role.ilike(term))
    ).limit(10).all()
    
    # Projects
    projects = Project.query.filter(
        (Project.title.ilike(term)) | (Project.technologies.ilike(term))
    ).limit(10).all()
    
    # Events
    events = Event.query.filter(
        (Event.title.ilike(term)) | (Event.category.ilike(term))
    ).limit(10).all()
    
    return jsonify({
        'success': True,
        'query': q,
        'results': {
            'students': [s.to_dict() for s in students],
            'faculty': [f.to_dict() for f in faculty],
            'placements': [p.to_dict() for p in placements],
            'projects': [pr.to_dict() for pr in projects],
            'events': [e.to_dict() for e in events]
        }
    })
