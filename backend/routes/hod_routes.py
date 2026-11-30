import csv
import io
from xml.sax.saxutils import escape

from flask import Blueprint, jsonify, request, send_file
from sqlalchemy import func
from backend.models import (
    db, User, UserRole, StudentProfile, FacultyProfile, AlumniProfile,
    Placement, PlacementOutcomeStatus, PlacementOutcomeVerification, Internship, Project,
    Certification, Achievement, Event,
    OnlineClass, Notification, AuditLog, VerificationStatus
)
from backend.auth import log_audit, require_role
from backend.analytics.department_analytics import build_department_snapshot
from backend.placement_data import placement_outcomes_with_ids, placement_summary

hod_bp = Blueprint('hod', __name__, url_prefix='/api/hod')
PLACEMENT_STATUSES = [
    'Reported', 'In Progress', 'Internship', 'Offer Received',
    'PPO / Full-time', 'Accepted', 'Declined', 'Not Proceeding'
]
PLACEMENT_TYPES = [
    'Full-time offer', 'Internship', 'PPO / upgrade', 'Internship + full-time'
]
PLACEMENT_VERIFICATION_STATUSES = ['Unverified', 'Verified', 'Needs Evidence', 'Rejected']


def _filtered_placement_outcomes():
    outcomes = placement_outcomes_with_ids()
    query = request.args.get('q', '').strip()
    batch = request.args.get('batch', '').strip()
    status_filter = request.args.get('status', '').strip()
    verification_filter = request.args.get('verification_status', '').strip()
    outcome_type = request.args.get('outcome_type', '').strip()

    if len(query) > 100:
        return None, 'Search query must be 100 characters or fewer.'
    if batch and batch not in placement_summary()['batch_counts']:
        return None, 'Unknown placement batch.'
    if status_filter and status_filter not in PLACEMENT_STATUSES:
        return None, 'Unknown placement status.'
    if verification_filter and verification_filter not in PLACEMENT_VERIFICATION_STATUSES:
        return None, 'Unknown offer verification status.'
    if outcome_type and outcome_type not in PLACEMENT_TYPES:
        return None, 'Unknown placement outcome type.'

    status_rows = {
        row.outcome_key: row.status
        for row in PlacementOutcomeStatus.query.all()
    }
    verification_rows = {
        row.outcome_key: row.status
        for row in PlacementOutcomeVerification.query.all()
    }
    for outcome in outcomes:
        outcome['status'] = status_rows.get(outcome['outcome_id'], 'Reported')
        outcome['verification_status'] = verification_rows.get(outcome['outcome_id'], 'Unverified')

    if batch:
        outcomes = [outcome for outcome in outcomes if outcome['batch'] == batch]
    if status_filter:
        outcomes = [outcome for outcome in outcomes if outcome['status'] == status_filter]
    if verification_filter:
        outcomes = [
            outcome for outcome in outcomes
            if outcome['verification_status'] == verification_filter
        ]
    if outcome_type:
        outcomes = [outcome for outcome in outcomes if outcome['outcome_type'] == outcome_type]
    if query:
        query_lower = query.casefold()
        outcomes = [
            outcome for outcome in outcomes
            if any(query_lower in str(outcome[key]).casefold()
                   for key in ('candidate', 'company', 'details'))
        ]
    return outcomes, None


def _placement_filtered_summary(outcomes):
    packages = [item['package_lpa'] for item in outcomes if item['package_lpa'] is not None]
    batch_counts = {}
    for outcome in outcomes:
        batch_counts[outcome['batch']] = batch_counts.get(outcome['batch'], 0) + 1
    return {
        'total_records': len(outcomes),
        'confirmed_package_records': len(packages),
        'verified_records': sum(item['verification_status'] == 'Verified' for item in outcomes),
        'average_package_lpa': round(sum(packages) / len(packages), 2) if packages else None,
        'highest_package_lpa': round(max(packages), 2) if packages else None,
        'batch_counts': batch_counts,
        'package_distribution': [
            {'range': '> 8 LPA', 'count': sum(value > 8 for value in packages)},
            {'range': '5 - 8 LPA', 'count': sum(5 <= value <= 8 for value in packages)},
            {'range': '< 5 LPA', 'count': sum(value < 5 for value in packages)},
        ],
    }


@hod_bp.route('/placement-analytics', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def get_placement_analytics():
    outcomes, error = _filtered_placement_outcomes()
    if error:
        return jsonify({'error': error}), 400
    return jsonify({
        'success': True,
        'summary': _placement_filtered_summary(outcomes),
        'overall_summary': placement_summary(),
        'statuses': PLACEMENT_STATUSES,
        'verification_statuses': PLACEMENT_VERIFICATION_STATUSES,
        'outcome_types': sorted({outcome['outcome_type'] for outcome in placement_outcomes_with_ids()}),
        'records': outcomes,
    })


@hod_bp.route('/placement-outcomes/<outcome_id>/status', methods=['PATCH'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def update_placement_outcome_status(outcome_id):
    if not any(item['outcome_id'] == outcome_id for item in placement_outcomes_with_ids()):
        return jsonify({'error': 'Placement outcome not found.'}), 404
    data = request.get_json(silent=True) or {}
    status = data.get('status')
    if status not in PLACEMENT_STATUSES:
        return jsonify({'error': 'Choose a valid placement status.'}), 400

    outcome_status = PlacementOutcomeStatus.query.filter_by(outcome_key=outcome_id).first()
    if outcome_status:
        outcome_status.status = status
        outcome_status.updated_by_user_id = request.current_user.id
    else:
        outcome_status = PlacementOutcomeStatus(
            outcome_key=outcome_id,
            status=status,
            updated_by_user_id=request.current_user.id,
        )
        db.session.add(outcome_status)
    db.session.commit()
    log_audit(
        'Update Placement Status',
        'Placement Outcome',
        f'{outcome_id} status changed to {status}.',
    )
    return jsonify({'success': True, 'outcome_id': outcome_id, 'status': status})


@hod_bp.route('/placement-outcomes/<outcome_id>/verification', methods=['PATCH'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def update_placement_outcome_verification(outcome_id):
    if not any(item['outcome_id'] == outcome_id for item in placement_outcomes_with_ids()):
        return jsonify({'error': 'Placement outcome not found.'}), 404
    data = request.get_json(silent=True) or {}
    status = data.get('verification_status')
    if status not in PLACEMENT_VERIFICATION_STATUSES:
        return jsonify({'error': 'Choose a valid offer verification status.'}), 400

    verification = PlacementOutcomeVerification.query.filter_by(outcome_key=outcome_id).first()
    if verification:
        verification.status = status
        verification.updated_by_user_id = request.current_user.id
    else:
        verification = PlacementOutcomeVerification(
            outcome_key=outcome_id,
            status=status,
            updated_by_user_id=request.current_user.id,
        )
        db.session.add(verification)
    db.session.commit()
    log_audit(
        'Update Offer Verification',
        'Placement Outcome',
        f'{outcome_id} verification status changed to {status}.',
    )
    return jsonify({
        'success': True,
        'outcome_id': outcome_id,
        'verification_status': status,
    })


@hod_bp.route('/placement-analytics.csv', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def export_placement_analytics_csv():
    outcomes, error = _filtered_placement_outcomes()
    if error:
        return jsonify({'error': error}), 400
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        'Batch', 'Candidate', 'Company', 'Outcome type', 'Details',
        'Package', 'Status', 'Offer verification',
    ])
    for item in outcomes:
        writer.writerow([
            item['batch'], item['candidate'], item['company'], item['outcome_type'],
            item['details'], item['package_display'], item['status'],
            item['verification_status'],
        ])
    return send_file(
        io.BytesIO(('\ufeff' + buffer.getvalue()).encode('utf-8')),
        mimetype='text/csv',
        as_attachment=True,
        download_name='BEC_AIML_Placement_Analytics.csv',
    )


@hod_bp.route('/placement-analytics.pdf', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def export_placement_analytics_pdf():
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import landscape, letter
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    outcomes, error = _filtered_placement_outcomes()
    if error:
        return jsonify({'error': error}), 400
    summary = _placement_filtered_summary(outcomes)
    buffer = io.BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=landscape(letter), rightMargin=28, leftMargin=28)
    styles = getSampleStyleSheet()
    cell_style = ParagraphStyle('PlacementCell', parent=styles['BodyText'], fontSize=7, leading=9)
    story = [
        Paragraph('BEC AIML Placement & Internship Analytics', styles['Title']),
        Paragraph(
            f"{summary['total_records']} records · "
            f"Average listed package: {summary['average_package_lpa'] or '—'} LPA · "
            f"Highest listed package: {summary['highest_package_lpa'] or '—'} LPA",
            styles['Normal'],
        ),
        Spacer(1, 12),
    ]
    rows = [[Paragraph(f'<b>{heading}</b>', cell_style) for heading in
             ('Batch', 'Candidate', 'Company', 'Outcome type', 'Details', 'Package', 'Status', 'Verification')]]
    for item in outcomes:
        rows.append([
            Paragraph(escape(str(item[key] or '—').replace('₹', 'INR ')), cell_style)
            for key in (
                'batch', 'candidate', 'company', 'outcome_type', 'details',
                'package_display', 'status', 'verification_status',
            )
        ])
    table = Table(rows, colWidths=[42, 100, 105, 75, 125, 95, 70, 75], repeatRows=1)
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
        ('PADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(table)
    document.build(story)
    buffer.seek(0)
    return send_file(
        buffer,
        mimetype='application/pdf',
        as_attachment=True,
        download_name='BEC_AIML_Placement_Analytics.pdf',
    )

@hod_bp.route('/command-center', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def get_command_center_metrics():
    """Return a live, database-backed department snapshot."""
    snapshot = build_department_snapshot()
    metrics = snapshot['metrics']
    pending = snapshot['pending_breakdown']
    total_pending = sum(pending.values())
    active_classes = OnlineClass.query.filter_by(is_active=True).count()
    unread_notices = Notification.query.count()
    snapshot['metrics']['total_pending_approvals'] = total_pending
    snapshot['metrics']['active_online_classes'] = active_classes
    snapshot['metrics']['unread_announcements'] = unread_notices
    return jsonify({
        'success': True,
        **snapshot,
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
@require_role([UserRole.HOD, UserRole.FACULTY])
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
