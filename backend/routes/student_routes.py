import json
from flask import Blueprint, request, jsonify
from backend.models import (
    db, StudentProfile, StudentSkill, Project, Internship, Certification,
    Placement, VerificationStatus, UserRole
)
from backend.auth import require_role, log_audit
from backend.analytics.department_analytics import build_student_analytics

student_bp = Blueprint('student', __name__, url_prefix='/api/student')

@student_bp.route('/profile', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def get_student_profile():
    user = request.current_user
    student_id = request.args.get('student_id')
    
    if student_id and user.role in [UserRole.HOD, UserRole.FACULTY]:
        profile = StudentProfile.query.get(student_id)
    else:
        profile = user.student_profile
        
    if not profile:
        return jsonify({'error': 'Student profile not found.'}), 404
        
    return jsonify({
        'success': True,
        'profile': profile.to_dict(),
        'skills': [s.to_dict() for s in profile.skills],
        'projects': [p.to_dict() for p in profile.projects],
        'internships': [i.to_dict() for i in profile.internships],
        'certifications': [c.to_dict() for c in profile.certifications],
        'placements': [pl.to_dict() for pl in profile.placements],
        'analytics': build_student_analytics(profile),
    })

@student_bp.route('/profile', methods=['POST'])
@require_role([UserRole.STUDENT])
def update_student_profile():
    user = request.current_user
    profile = user.student_profile
    if not profile:
        profile = StudentProfile(user_id=user.id, usn=f"2BA22AI{user.id:03d}")
        db.session.add(profile)
        
    data = request.get_json() or {}
    if 'usn' in data: profile.usn = data['usn'].upper()
    if 'semester' in data: profile.semester = int(data['semester'])
    if 'section' in data: profile.section = data['section'].upper()
    if 'college_email' in data: profile.college_email = data['college_email']
    if 'phone' in data: profile.phone = data['phone']
    if 'photo_url' in data: profile.photo_url = data['photo_url']
    if 'cgpa' in data: profile.cgpa = float(data['cgpa'])
    if 'sgpa_history' in data: profile.sgpa_json = json.dumps(data['sgpa_history'])
    if 'bio' in data: profile.bio = data['bio']
    
    profile.verification_status = VerificationStatus.APPROVED
    profile.completion_pct = 100
    db.session.commit()
    
    log_audit('Update Profile', 'Student Profile', f"Student {user.full_name} updated profile details.", user=user)
    return jsonify({'success': True, 'message': 'Profile updated & 100% verified successfully!', 'profile': profile.to_dict()})

@student_bp.route('/skill', methods=['POST'])
@require_role([UserRole.STUDENT])
def add_student_skill():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    skill_name = data.get('skill_name', '').strip()
    category = data.get('category', 'Technical')
    proficiency = data.get('proficiency_level', 'Intermediate')
    
    if not skill_name:
        return jsonify({'error': 'Skill name is required.'}), 400
        
    skill = StudentSkill(
        student_profile_id=profile.id,
        skill_name=skill_name,
        category=category,
        proficiency_level=proficiency,
        verification_status=VerificationStatus.APPROVED
    )
    db.session.add(skill)
    profile.calculate_completion()
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Skill added.', 'skill': skill.to_dict()})

@student_bp.route('/project', methods=['POST'])
@require_role([UserRole.STUDENT])
def add_student_project():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    
    project = Project(
        student_profile_id=profile.id,
        title=data.get('title', 'Untitled Project'),
        description=data.get('description', ''),
        technologies=data.get('technologies', 'Python, ML'),
        github_url=data.get('github_url'),
        live_demo_url=data.get('live_demo_url'),
        team_members=data.get('team_members'),
        report_url=data.get('report_url'),
        image_url=data.get('image_url'),
        verification_status=VerificationStatus.SUBMITTED
    )
    db.session.add(project)
    profile.calculate_completion()
    db.session.commit()
    
    log_audit('Submit Project', 'Project Record', f"Student {user.full_name} submitted project: {project.title}", user=user)
    return jsonify({'success': True, 'message': 'Project submitted for verification.', 'project': project.to_dict()})

@student_bp.route('/internship', methods=['POST'])
@require_role([UserRole.STUDENT])
def add_student_internship():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    
    internship = Internship(
        student_profile_id=profile.id,
        company_name=data.get('company_name', 'Tech Company'),
        role=data.get('role', 'AI Intern'),
        duration_months=int(data.get('duration_months', 3)),
        stipend=data.get('stipend', '₹15,000 / month'),
        description=data.get('description', ''),
        certificate_url=data.get('certificate_url'),
        verification_status=VerificationStatus.SUBMITTED
    )
    db.session.add(internship)
    profile.calculate_completion()
    db.session.commit()
    
    log_audit('Submit Internship', 'Internship Record', f"Student {user.full_name} submitted internship at {internship.company_name}", user=user)
    return jsonify({'success': True, 'message': 'Internship submitted for verification.', 'internship': internship.to_dict()})

@student_bp.route('/certification', methods=['POST'])
@require_role([UserRole.STUDENT])
def add_student_certification():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    
    cert = Certification(
        student_profile_id=profile.id,
        title=data.get('title', 'Certification Title'),
        issuing_organization=data.get('issuing_organization', 'Coursera / NPTEL'),
        issue_date=data.get('issue_date', '2026'),
        credential_id=data.get('credential_id'),
        certificate_file_url=data.get('certificate_file_url'),
        verification_status=VerificationStatus.SUBMITTED
    )
    db.session.add(cert)
    profile.calculate_completion()
    db.session.commit()
    
    log_audit('Submit Certification', 'Certification Record', f"Student {user.full_name} submitted cert: {cert.title}", user=user)
    return jsonify({'success': True, 'message': 'Certification submitted for verification.', 'certification': cert.to_dict()})

@student_bp.route('/placement', methods=['POST'])
@require_role([UserRole.STUDENT])
def add_student_placement():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    
    placement = Placement(
        student_profile_id=profile.id,
        batch=data.get('batch', '2022-2026'),
        company_name=data.get('company_name', ''),
        job_role=data.get('job_role', 'Software Engineer'),
        package_lpa=float(data.get('package_lpa', 6.0)),
        placement_year=int(data.get('placement_year', 2026)),
        offer_letter_url=data.get('offer_letter_url'),
        verification_status=VerificationStatus.SUBMITTED
    )
    db.session.add(placement)
    profile.calculate_completion()
    db.session.commit()
    
    log_audit('Submit Placement', 'Placement Record', f"Student {user.full_name} submitted placement offer at {placement.company_name}", user=user)
    return jsonify({'success': True, 'message': 'Placement offer submitted for HOD verification.', 'placement': placement.to_dict()})
