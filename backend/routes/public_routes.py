from flask import Blueprint, jsonify
from backend.models import FacultyProfile, Achievement, Placement, Event, Notification, VerificationStatus, db
from backend.analytics.department_analytics import build_department_snapshot
from backend.placement_data import placement_summary

public_bp = Blueprint('public', __name__, url_prefix='/api/public')

@public_bp.route('/faculty', methods=['GET'])
def get_public_faculty():
    """Exposes approved faculty profile information."""
    profiles = FacultyProfile.query.filter_by(verification_status=VerificationStatus.APPROVED).all()
    faculty_list = []
    for f in profiles:
        data = f.to_dict()
        data.pop('phone', None)
        faculty_list.append(data)
    return jsonify({'success': True, 'count': len(faculty_list), 'data': faculty_list})

@public_bp.route('/achievements', methods=['GET'])
def get_public_achievements():
    """Exposes non-identifying dates and categories for approved achievements."""
    achievements = Achievement.query.filter_by(verification_status=VerificationStatus.APPROVED).order_by(Achievement.created_at.desc()).all()
    return jsonify({
        'success': True,
        'count': len(achievements),
        'data': [
            {'category': achievement.category, 'date_achieved': achievement.date_achieved}
            for achievement in achievements
        ],
    })

@public_bp.route('/placements', methods=['GET'])
def get_public_placements():
    """Exposes approved placement aggregates without student-level records."""
    placements = Placement.query.filter_by(verification_status=VerificationStatus.APPROVED).all()
    
    total = len(placements)
    avg_package = sum(p.package_lpa for p in placements) / total if total > 0 else 0.0
    highest_package = max((p.package_lpa for p in placements), default=0.0)
    
    companies = {}
    for p in placements:
        c = p.company_name
        companies[c] = companies.get(c, 0) + 1
        
    return jsonify({
        'success': True,
        'statistics': {
            'total_placed_verified': total,
            'average_package_lpa': round(avg_package, 2),
            'highest_package_lpa': round(highest_package, 2),
            'top_recruiting_companies': companies
        },
        'placement_summary': placement_summary()
    })

@public_bp.route('/events', methods=['GET'])
def get_public_events():
    """Exposes approved AIML Association activities and workshops."""
    events = Event.query.filter_by(verification_status=VerificationStatus.APPROVED).order_by(Event.created_at.desc()).all()
    return jsonify({
        'success': True,
        'count': len(events),
        'data': [
            {
                'title': event.title,
                'category': event.category,
                'event_date': event.event_date,
                'time_str': event.time_str,
                'venue': event.venue,
                'description': event.description,
                'objectives': event.objectives,
                'participant_count': event.participant_count,
            }
            for event in events
        ],
    })

@public_bp.route('/announcements', methods=['GET'])
def get_public_announcements():
    """Exposes general department announcements marked for public visibility."""
    notices = Notification.query.filter(Notification.target_audience.in_(['All Students', 'All Faculty', 'Public'])).order_by(Notification.created_at.desc()).limit(10).all()
    return jsonify({
        'success': True,
        'data': [
            {
                'title': notice.title,
                'message': notice.message,
                'category': notice.category,
                'created_at': notice.created_at.isoformat() if notice.created_at else None,
            }
            for notice in notices
        ],
    })

@public_bp.route('/department-summary', methods=['GET'])
def get_department_summary():
    """Summary overview of the department."""
    faculty_count = FacultyProfile.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    placement_count = Placement.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    events_count = Event.query.filter_by(verification_status=VerificationStatus.APPROVED).count()
    
    return jsonify({
        'success': True,
        'department': 'Artificial Intelligence & Machine Learning',
        'college': 'Basaveshwar Engineering College, Bagalkote',
        'metrics': {
            'faculty_count': faculty_count,
            'verified_placements': placement_count,
            'association_activities': events_count,
            'digital_twin_status': 'Active & Operational'
        }
    })

@public_bp.route('/digital-twin-summary', methods=['GET'])
def get_digital_twin_summary():
    """Public aggregate-only snapshot; never includes individual student records."""
    snapshot = build_department_snapshot()
    consolidated_summary = placement_summary()
    events = Event.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).order_by(Event.created_at.desc()).limit(5).all()
    achievements = Achievement.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).order_by(Achievement.created_at.desc()).limit(5).all()

    return jsonify({
        'success': True,
        'metrics': snapshot['metrics'],
        'analytics': snapshot['analytics'],
        'early_support': snapshot['early_support'],
        'placement_summary': consolidated_summary,
        'synchronization': snapshot['synchronization'],
        'activity_timeline': [
            {
                'type': 'event',
                'title': event.title,
                'category': event.category,
                'date': event.event_date,
            }
            for event in events
        ] + [
            {
                'type': 'achievement',
                'title': 'Department achievement recorded',
                'category': achievement.category,
                'date': achievement.date_achieved,
            }
            for achievement in achievements
        ],
    })
