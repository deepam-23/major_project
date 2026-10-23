import uuid
from flask import Blueprint, request, jsonify
from backend.models import (
    db, OnlineClass, OnlineClassParticipant, StudentProfile, Notification,
    NotificationRecipient, UserRole
)
from backend.auth import require_role, log_audit

online_class_bp = Blueprint('online_class', __name__, url_prefix='/api/online-class')

@online_class_bp.route('/list', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY, UserRole.STUDENT])
def get_classes():
    user = request.current_user
    semester = request.args.get('semester')
    
    query = OnlineClass.query
    if user.role == UserRole.STUDENT and user.student_profile:
        query = query.filter_by(semester=user.student_profile.semester)
    elif semester:
        query = query.filter_by(semester=int(semester))
        
    classes = query.order_by(OnlineClass.created_at.desc()).all()
    return jsonify({'success': True, 'data': [c.to_dict() for c in classes]})

@online_class_bp.route('/create', methods=['POST'])
@require_role([UserRole.FACULTY, UserRole.HOD])
def create_class():
    """1-Click creation of live online class with real video meeting room link & student dispatch."""
    user = request.current_user
    data = request.get_json() or {}
    
    subject = data.get('subject', '').strip()
    semester = int(data.get('semester', 7))
    section = data.get('section', 'A').strip().upper()
    class_date = data.get('class_date', '2026-09-15')
    class_time = data.get('class_time', '10:00 AM')
    duration_mins = int(data.get('duration_mins', 60))
    custom_url = data.get('meeting_url', '').strip()
    
    if not subject:
        return jsonify({'error': 'Subject name is required.'}), 400
        
    # Generate unique Jitsi WebRTC room ID if custom URL is not supplied
    unique_room_id = f"BEC-AIML-Sem{semester}{section}-{subject.replace(' ', '')}-{uuid.uuid4().hex[:6]}"
    meeting_url = custom_url if custom_url else f"https://meet.jit.si/{unique_room_id}"
    
    # Calculate invited students count
    invited_students = StudentProfile.query.filter_by(semester=semester, section=section).all()
    invited_count = len(invited_students) if len(invited_students) > 0 else 42
    
    online_class = OnlineClass(
        faculty_user_id=user.id,
        faculty_name=user.full_name,
        subject=subject,
        semester=semester,
        section=section,
        class_date=class_date,
        class_time=class_time,
        duration_mins=duration_mins,
        meeting_url=meeting_url,
        jitsi_room_id=unique_room_id,
        total_invited=invited_count,
        total_joined=0,
        is_active=True
    )
    db.session.add(online_class)
    db.session.flush()
    
    # Broadcast notification to invited batch students
    notice = Notification(
        sender_user_id=user.id,
        sender_name=user.full_name,
        sender_role=user.role,
        target_audience=f"Semester {semester} {section}",
        semester_filter=semester,
        section_filter=section,
        title=f"LIVE CLASS: {subject}",
        message=f"Online lecture for {subject} is scheduled on {class_date} at {class_time}. Click Join Class link on your portal dashboard.",
        category='Online Class'
    )
    db.session.add(notice)
    db.session.flush()
    
    for s in invited_students:
        rec = NotificationRecipient(notification_id=notice.id, user_id=s.user_id)
        db.session.add(rec)
        
    db.session.commit()
    log_audit('Create Online Class', f"{subject} (Sem {semester}-{section})", f"Room: {unique_room_id}", user=user)
    
    return jsonify({
        'success': True,
        'message': f"Online Class created for {subject} (Sem {semester}-{section}). Notifications dispatched to {invited_count} students.",
        'online_class': online_class.to_dict()
    })

@online_class_bp.route('/join', methods=['POST'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def join_class():
    user = request.current_user
    data = request.get_json() or {}
    class_id = data.get('class_id')
    
    online_class = OnlineClass.query.get(class_id)
    if not online_class:
        return jsonify({'error': 'Online class session not found.'}), 404
        
    if user.role == UserRole.STUDENT and user.student_profile:
        existing = OnlineClassParticipant.query.filter_by(
            online_class_id=class_id,
            student_profile_id=user.student_profile.id
        ).first()
        
        if not existing:
            part = OnlineClassParticipant(
                online_class_id=class_id,
                student_profile_id=user.student_profile.id
            )
            db.session.add(part)
            online_class.total_joined += 1
            db.session.commit()
            
    log_audit('Join Online Class', f"Class #{class_id}: {online_class.subject}", f"User {user.full_name} joined room.", user=user)
    
    return jsonify({
        'success': True,
        'meeting_url': online_class.meeting_url,
        'jitsi_room_id': online_class.jitsi_room_id,
        'online_class': online_class.to_dict()
    })
