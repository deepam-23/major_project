from datetime import datetime
from flask import Blueprint, request, jsonify
from backend.models import (
    db, Notification, NotificationRecipient, User, StudentProfile, UserRole
)
from backend.auth import require_role, log_audit, get_current_user

notification_bp = Blueprint('notification', __name__, url_prefix='/api/notifications')

@notification_bp.route('', methods=['GET'])
def get_user_notifications():
    user = get_current_user()
    if not user:
        return jsonify({'success': True, 'unread_count': 0, 'data': []})
        
    recipients = NotificationRecipient.query.filter_by(user_id=user.id).order_by(NotificationRecipient.id.desc()).all()
    
    result = []
    unread_count = 0
    for r in recipients:
        n = r.notification.to_dict()
        n['is_read'] = r.is_read
        if not r.is_read:
            unread_count += 1
        result.append(n)
        
    return jsonify({
        'success': True,
        'unread_count': unread_count,
        'data': result
    })

@notification_bp.route('/send', methods=['POST'])
@require_role([UserRole.HOD, UserRole.FACULTY, UserRole.ASSOCIATION])
def send_notification():
    """Sends targeted department announcement with read/unread recipient tracking."""
    user = request.current_user
    data = request.get_json() or {}
    
    title = data.get('title', '').strip()
    message = data.get('message', '').strip()
    target_audience = data.get('target_audience', 'All Students')
    semester_filter = data.get('semester_filter')
    section_filter = data.get('section_filter')
    attachment_url = data.get('attachment_url')
    category = data.get('category', 'General Notice')
    
    if not title or not message:
        return jsonify({'error': 'Title and message are required.'}), 400
        
    notice = Notification(
        sender_user_id=user.id,
        sender_name=user.full_name,
        sender_role=user.role,
        target_audience=target_audience,
        semester_filter=int(semester_filter) if semester_filter else None,
        section_filter=section_filter,
        title=title,
        message=message,
        attachment_url=attachment_url,
        category=category,
        is_scheduled=bool(data.get('is_scheduled', False)),
        scheduled_for=data.get('scheduled_for')
    )
    db.session.add(notice)
    db.session.flush()
    
    # Target recipient resolution logic
    recipients_users = []
    if target_audience == 'All Students':
        recipients_users = User.query.filter_by(role=UserRole.STUDENT).all()
    elif target_audience == 'All Faculty':
        recipients_users = User.query.filter(User.role.in_([UserRole.FACULTY, UserRole.HOD])).all()
    elif target_audience == 'All Alumni':
        recipients_users = User.query.filter_by(role=UserRole.ALUMNI).all()
    elif target_audience == 'Specific Semester' and semester_filter:
        students = StudentProfile.query.filter_by(semester=int(semester_filter)).all()
        recipients_users = [s.user for s in students if s.user]
    else:
        recipients_users = User.query.all()
        
    count = 0
    for u in recipients_users:
        r = NotificationRecipient(notification_id=notice.id, user_id=u.id, is_read=False)
        db.session.add(r)
        count += 1
        
    db.session.commit()
    log_audit('Send Notification', f"Notice '{title}'", f"Audience: {target_audience} ({count} recipients)", user=user)
    
    return jsonify({
        'success': True,
        'message': f"Department notice sent successfully to {count} recipients.",
        'notification': notice.to_dict()
    })

@notification_bp.route('/mark-read', methods=['POST'])
def mark_read():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Unauthorized'}), 401
        
    data = request.get_json() or {}
    notification_id = data.get('notification_id')
    
    if notification_id:
        rec = NotificationRecipient.query.filter_by(notification_id=notification_id, user_id=user.id).first()
        if rec and not rec.is_read:
            rec.is_read = True
            rec.read_at = datetime.utcnow()
            db.session.commit()
    else:
        # Mark all read
        recs = NotificationRecipient.query.filter_by(user_id=user.id, is_read=False).all()
        for r in recs:
            r.is_read = True
            r.read_at = datetime.utcnow()
        db.session.commit()
        
    return jsonify({'success': True, 'message': 'Notification read status updated.'})

@notification_bp.route('/history', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def notification_history():
    notices = Notification.query.order_by(Notification.created_at.desc()).all()
    return jsonify({'success': True, 'data': [n.to_dict() for n in notices]})
