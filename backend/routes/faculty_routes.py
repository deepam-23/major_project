import json
from flask import Blueprint, request, jsonify
from backend.models import db, FacultyProfile, UserRole, VerificationStatus
from backend.auth import require_role, log_audit

faculty_bp = Blueprint('faculty', __name__, url_prefix='/api/faculty')

@faculty_bp.route('/profile', methods=['GET'])
@require_role([UserRole.FACULTY, UserRole.HOD, UserRole.STUDENT])
def get_faculty_profile():
    user = request.current_user
    faculty_id = request.args.get('faculty_id')
    
    if faculty_id:
        profile = FacultyProfile.query.get(faculty_id)
    else:
        profile = user.faculty_profile
        
    if not profile:
        return jsonify({'error': 'Faculty profile not found.'}), 404
        
    return jsonify({'success': True, 'data': profile.to_dict()})

@faculty_bp.route('/profile', methods=['POST'])
@require_role([UserRole.FACULTY, UserRole.HOD])
def update_faculty_profile():
    user = request.current_user
    profile = user.faculty_profile
    if not profile:
        profile = FacultyProfile(
            user_id=user.id,
            employee_id=f"BEC-AIML-{user.id:03d}",
            designation='Assistant Professor',
            official_email=user.email
        )
        db.session.add(profile)
        
    data = request.get_json() or {}
    if 'employee_id' in data: profile.employee_id = data['employee_id']
    if 'designation' in data: profile.designation = data['designation']
    if 'official_email' in data: profile.official_email = data['official_email']
    if 'phone' in data: profile.phone = data['phone']
    if 'photo_url' in data: profile.photo_url = data['photo_url']
    if 'qualification' in data: profile.qualification = data['qualification']
    if 'specialization' in data: profile.specialization = data['specialization']
    if 'experience_years' in data: profile.experience_years = int(data['experience_years'])
    
    if 'subjects_handled' in data: profile.subjects_handled_json = json.dumps(data['subjects_handled'])
    if 'academic_responsibilities' in data: profile.academic_responsibilities = data['academic_responsibilities']
    if 'mentoring_responsibilities' in data: profile.mentoring_responsibilities = data['mentoring_responsibilities']
    if 'resume_url' in data: profile.resume_url = data['resume_url']
    if 'research_interests' in data: profile.research_interests = data['research_interests']
    if 'publications' in data: profile.publications_json = json.dumps(data['publications'])
    if 'patents' in data: profile.patents_json = json.dumps(data['patents'])
    
    profile.verification_status = VerificationStatus.APPROVED
    profile.completion_pct = 100
        
    db.session.commit()
    log_audit('Update Profile', 'Faculty Profile', f"Faculty {user.full_name} updated profile details.", user=user)
    
    return jsonify({'success': True, 'message': 'Faculty profile updated & 100% verified successfully!', 'data': profile.to_dict()})

@faculty_bp.route('/list', methods=['GET'])
def list_faculty():
    faculty = FacultyProfile.query.all()
    return jsonify({'success': True, 'count': len(faculty), 'data': [f.to_dict() for f in faculty]})
