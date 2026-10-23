from flask import Blueprint, jsonify
from backend.models import FacultyProfile, Achievement, Placement, Event, Notification, VerificationStatus, db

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
    """Exposes approved student & faculty achievements."""
    achievements = Achievement.query.filter_by(verification_status=VerificationStatus.APPROVED).order_by(Achievement.created_at.desc()).all()
    return jsonify({'success': True, 'count': len(achievements), 'data': [a.to_dict() for a in achievements]})

@public_bp.route('/placements', methods=['GET'])
def get_public_placements():
    """Exposes approved placement statistics and company highlights."""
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
        'records': [p.to_dict() for p in placements[:10]]
    })

@public_bp.route('/events', methods=['GET'])
def get_public_events():
    """Exposes approved AIML Association activities and workshops."""
    events = Event.query.filter_by(verification_status=VerificationStatus.APPROVED).order_by(Event.created_at.desc()).all()
    return jsonify({'success': True, 'count': len(events), 'data': [e.to_dict() for e in events]})

@public_bp.route('/announcements', methods=['GET'])
def get_public_announcements():
    """Exposes general department announcements marked for public visibility."""
    notices = Notification.query.filter(Notification.target_audience.in_(['All Students', 'All Faculty', 'Public'])).order_by(Notification.created_at.desc()).limit(10).all()
    return jsonify({'success': True, 'data': [n.to_dict() for n in notices]})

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
