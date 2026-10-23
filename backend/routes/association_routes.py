from flask import Blueprint, request, jsonify
from backend.models import db, Event, EventParticipant, VerificationStatus, UserRole
from backend.auth import require_role, log_audit

association_bp = Blueprint('association', __name__, url_prefix='/api/association')

@association_bp.route('/events', methods=['GET'])
def get_events():
    category = request.args.get('category')
    query = Event.query
    if category:
        query = query.filter_by(category=category)
    events = query.order_by(Event.created_at.desc()).all()
    return jsonify({'success': True, 'count': len(events), 'data': [e.to_dict() for e in events]})

@association_bp.route('/event', methods=['POST'])
@require_role([UserRole.ASSOCIATION, UserRole.FACULTY, UserRole.HOD])
def create_event():
    user = request.current_user
    data = request.get_json() or {}
    
    title = data.get('title', '').strip()
    category = data.get('category', 'Workshop')
    event_date = data.get('event_date', '2026-09-20')
    description = data.get('description', '')
    
    if not title or not description:
        return jsonify({'error': 'Event title and description are required.'}), 400
        
    event = Event(
        title=title,
        category=category,
        event_date=event_date,
        time_str=data.get('time_str', '10:00 AM'),
        venue=data.get('venue', 'AIML Department Seminar Hall'),
        faculty_coordinator=data.get('faculty_coordinator', 'Prof. Department Coordinator'),
        student_coordinator=data.get('student_coordinator', user.full_name),
        resource_person=data.get('resource_person', 'Industry Expert'),
        description=description,
        objectives=data.get('objectives', 'Hands-on practical training & skill advancement'),
        participant_count=int(data.get('participant_count', 45)),
        poster_url=data.get('poster_url'),
        report_url=data.get('report_url'),
        certificates_url=data.get('certificates_url'),
        verification_status=VerificationStatus.APPROVED if user.role == UserRole.HOD else VerificationStatus.SUBMITTED,
        created_by_user_id=user.id
    )
    db.session.add(event)
    db.session.commit()
    
    log_audit('Create Event', 'AIML Association', f"Created association event: '{title}' ({category})", user=user)
    return jsonify({'success': True, 'message': 'Association event created and submitted for HOD approval.', 'event': event.to_dict()})
