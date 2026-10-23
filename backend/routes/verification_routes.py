from flask import Blueprint, request, jsonify
from backend.models import (
    db, StudentProfile, FacultyProfile, AlumniProfile, Placement, Internship,
    Project, Certification, Achievement, Event, VerificationStatus, UserRole,
    Notification, NotificationRecipient
)
from backend.auth import require_role, log_audit

verification_bp = Blueprint('verification', __name__, url_prefix='/api/verification')

@verification_bp.route('/pending', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def get_pending_items():
    """Retrieves all pending submissions across all categories for HOD/Faculty verification."""
    
    pending_students = StudentProfile.query.filter(StudentProfile.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_faculty = FacultyProfile.query.filter(FacultyProfile.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_alumni = AlumniProfile.query.filter(AlumniProfile.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    
    pending_placements = Placement.query.filter(Placement.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_internships = Internship.query.filter(Internship.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_projects = Project.query.filter(Project.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_certifications = Certification.query.filter(Certification.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_achievements = Achievement.query.filter(Achievement.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    pending_events = Event.query.filter(Event.verification_status.in_([VerificationStatus.SUBMITTED, VerificationStatus.UNDER_REVIEW])).all()
    
    items = []
    
    for s in pending_students:
        items.append({'type': 'Student Profile', 'id': s.id, 'title': f"Student Profile: {s.user.full_name} ({s.usn})", 'submitted_by': s.user.full_name, 'status': s.verification_status, 'data': s.to_dict()})
    for f in pending_faculty:
        items.append({'type': 'Faculty Profile', 'id': f.id, 'title': f"Faculty Profile: {f.user.full_name}", 'submitted_by': f.user.full_name, 'status': f.verification_status, 'data': f.to_dict()})
    for a in pending_alumni:
        items.append({'type': 'Alumni Profile', 'id': a.id, 'title': f"Alumni Profile: {a.user.full_name} ({a.batch})", 'submitted_by': a.user.full_name, 'status': a.verification_status, 'data': a.to_dict()})
    for p in pending_placements:
        items.append({'type': 'Placement Record', 'id': p.id, 'title': f"Placement: {p.student.user.full_name} @ {p.company_name} ({p.package_lpa} LPA)", 'submitted_by': p.student.user.full_name, 'status': p.verification_status, 'data': p.to_dict()})
    for i in pending_internships:
        items.append({'type': 'Internship Record', 'id': i.id, 'title': f"Internship: {i.student.user.full_name} @ {i.company_name}", 'submitted_by': i.student.user.full_name, 'status': i.verification_status, 'data': i.to_dict()})
    for pr in pending_projects:
        items.append({'type': 'Project Record', 'id': pr.id, 'title': f"Project: {pr.title} by {pr.student.user.full_name}", 'submitted_by': pr.student.user.full_name, 'status': pr.verification_status, 'data': pr.to_dict()})
    for c in pending_certifications:
        items.append({'type': 'Certification Record', 'id': c.id, 'title': f"Cert: {c.title} ({c.issuing_organization})", 'submitted_by': c.student.user.full_name, 'status': c.verification_status, 'data': c.to_dict()})
    for ac in pending_achievements:
        items.append({'type': 'Achievement Record', 'id': ac.id, 'title': f"Achievement: {ac.title}", 'submitted_by': ac.user_name if hasattr(ac, 'user_name') else 'User', 'status': ac.verification_status, 'data': ac.to_dict()})
    for e in pending_events:
        items.append({'type': 'Association Activity', 'id': e.id, 'title': f"Event: {e.title} ({e.category})", 'submitted_by': 'AIML Association Coordinator', 'status': e.verification_status, 'data': e.to_dict()})

    return jsonify({'success': True, 'count': len(items), 'data': items})

@verification_bp.route('/action', methods=['POST'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def verification_action():
    """Executes APPROVE, REJECT, or REQUEST_CORRECTION action on a submitted record."""
    data = request.get_json() or {}
    item_type = data.get('type')
    item_id = data.get('id')
    action = data.get('action') # Approved, Rejected, Correction Required
    reason = data.get('reason', '')
    
    if not item_type or not item_id or not action:
        return jsonify({'error': 'Missing type, id, or action parameter.'}), 400
        
    target_obj = None
    target_user_id = None
    title_str = ""
    
    if item_type == 'Student Profile':
        target_obj = StudentProfile.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.user_id
            title_str = f"Student Profile ({target_obj.usn})"
    elif item_type == 'Faculty Profile':
        target_obj = FacultyProfile.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.user_id
            title_str = f"Faculty Profile ({target_obj.employee_id})"
    elif item_type == 'Alumni Profile':
        target_obj = AlumniProfile.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.user_id
            title_str = f"Alumni Profile ({target_obj.usn})"
    elif item_type == 'Placement Record':
        target_obj = Placement.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.student.user_id
            title_str = f"Placement ({target_obj.company_name})"
    elif item_type == 'Internship Record':
        target_obj = Internship.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.student.user_id
            title_str = f"Internship ({target_obj.company_name})"
    elif item_type == 'Project Record':
        target_obj = Project.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.student.user_id
            title_str = f"Project ({target_obj.title})"
    elif item_type == 'Certification Record':
        target_obj = Certification.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.student.user_id
            title_str = f"Certification ({target_obj.title})"
    elif item_type == 'Achievement Record':
        target_obj = Achievement.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.user_id
            title_str = f"Achievement ({target_obj.title})"
    elif item_type == 'Association Activity':
        target_obj = Event.query.get(item_id)
        if target_obj:
            target_user_id = target_obj.created_by_user_id
            title_str = f"Association Event ({target_obj.title})"
            
    if not target_obj:
        return jsonify({'error': 'Target record not found.'}), 404
        
    target_obj.verification_status = action
    if hasattr(target_obj, 'rejection_reason'):
        target_obj.rejection_reason = reason
        
    # Re-calculate profile completion if applicable
    if hasattr(target_obj, 'calculate_completion'):
        target_obj.calculate_completion()
        
    db.session.commit()
    
    # Notify target user
    if target_user_id:
        notice = Notification(
            sender_user_id=request.current_user.id,
            sender_name=request.current_user.full_name,
            sender_role=request.current_user.role,
            target_audience='Direct User',
            title=f"Verification Update: {action}",
            message=f"Your submission '{title_str}' was status set to: {action}. {f'Comment: {reason}' if reason else ''}",
            category='Verification Update'
        )
        db.session.add(notice)
        db.session.flush()
        recipient = NotificationRecipient(notification_id=notice.id, user_id=target_user_id)
        db.session.add(recipient)
        db.session.commit()
        
    log_audit('Verification Action', f"{item_type} ID #{item_id}", f"Status updated to '{action}'. Reason: {reason}")
    
    return jsonify({
        'success': True,
        'message': f"Record status successfully updated to {action}.",
        'item': {'type': item_type, 'id': item_id, 'status': action}
    })
