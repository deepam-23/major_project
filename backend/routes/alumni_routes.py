from flask import Blueprint, request, jsonify
from backend.models import db, AlumniProfile, UserRole, VerificationStatus
from backend.auth import require_role, log_audit

alumni_bp = Blueprint('alumni', __name__, url_prefix='/api/alumni')

@alumni_bp.route('/profile', methods=['GET'])
@require_role([UserRole.ALUMNI, UserRole.HOD, UserRole.FACULTY])
def get_alumni_profile():
    user = request.current_user
    alumni_id = request.args.get('alumni_id')
    
    if user.role == UserRole.ALUMNI:
        profile = user.alumni_profile
        if alumni_id and (not profile or str(profile.id) != alumni_id):
            return jsonify({'error': 'You can only view your own alumni profile.'}), 403
    elif alumni_id:
        profile = AlumniProfile.query.get(alumni_id)
    else:
        profile = None
        
    if not profile:
        return jsonify({'error': 'Alumni profile not found.'}), 404
        
    return jsonify({'success': True, 'data': profile.to_dict()})

@alumni_bp.route('/profile', methods=['POST'])
@require_role([UserRole.ALUMNI])
def update_alumni_profile():
    user = request.current_user
    profile = user.alumni_profile
    if not profile:
        profile = AlumniProfile(user_id=user.id, usn=f"2BA19AI{user.id:03d}", batch='2019-2023')
        db.session.add(profile)
        
    data = request.get_json() or {}
    if 'usn' in data: profile.usn = data['usn'].upper()
    if 'batch' in data: profile.batch = data['batch']
    if 'graduation_year' in data: profile.graduation_year = int(data['graduation_year'])
    if 'current_company' in data: profile.current_company = data['current_company']
    if 'current_job_role' in data: profile.current_job_role = data['current_job_role']
    if 'industry' in data: profile.industry = data['industry']
    if 'current_location' in data: profile.current_location = data['current_location']
    if 'higher_studies' in data: profile.higher_studies = bool(data['higher_studies'])
    if 'higher_studies_uni' in data: profile.higher_studies_uni = data['higher_studies_uni']
    if 'placement_package' in data: profile.placement_package = float(data['placement_package'])
    if 'linkedin_url' in data: profile.linkedin_url = data['linkedin_url']
    if 'github_url' in data: profile.github_url = data['github_url']
    if 'portfolio_url' in data: profile.portfolio_url = data['portfolio_url']
    if 'proof_url' in data: profile.proof_url = data['proof_url']
    
    profile.verification_status = VerificationStatus.SUBMITTED
    db.session.commit()
    log_audit('Update Profile', 'Alumni Profile', f"Alumnus {user.full_name} updated career details.", user=user)
    
    return jsonify({'success': True, 'message': 'Alumni career details updated and submitted for HOD verification.', 'data': profile.to_dict()})

@alumni_bp.route('/list', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def list_alumni():
    company = request.args.get('company')
    batch = request.args.get('batch')
    
    query = AlumniProfile.query
    if company:
        query = query.filter(AlumniProfile.current_company.ilike(f"%{company}%"))
    if batch:
        query = query.filter_by(batch=batch)
        
    alumni = query.all()
    return jsonify({'success': True, 'count': len(alumni), 'data': [a.to_dict() for a in alumni]})
