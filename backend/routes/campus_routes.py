from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse

from flask import Blueprint, jsonify, request
from sqlalchemy import or_

from backend.auth import log_audit, require_role
from backend.models import (
    db,
    AlumniMentorProfile,
    Course,
    CourseOutcome,
    CourseOutcomeAttainment,
    CourseOutcomeMapping,
    Event,
    EventRegistration,
    LabBooking,
    LabResource,
    MentorshipRequest,
    Opportunity,
    OpportunityApplication,
    Project,
    ProjectShowcase,
    StudentProfile,
    SupportTicket,
    UserRole,
    VerificationStatus,
    SubjectAttendance,
    TimetableEntry,
    Examination,
    PlacementPreparation,
)

campus_bp = Blueprint('campus', __name__, url_prefix='/api/campus')

STAFF_ROLES = [UserRole.HOD, UserRole.FACULTY]
EVENT_MANAGERS = [UserRole.HOD, UserRole.FACULTY, UserRole.ASSOCIATION]
OPPORTUNITY_CATEGORIES = {'Internship', 'Job', 'Scholarship', 'Competition', 'Workshop', 'Other'}
SUPPORT_CATEGORIES = {'Academic', 'Placement', 'Technical', 'Wellbeing', 'Other'}
PROGRAM_OUTCOMES = {f'PO{i}' for i in range(1, 13)}


def _text(data, key, maximum, required=True):
    value = data.get(key)
    if not isinstance(value, str):
        return None if required else ''
    value = value.strip()
    if (required and not value) or len(value) > maximum:
        return None
    return value


def _is_integer(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _http_url(value):
    if value in (None, ''):
        return None
    if not isinstance(value, str) or len(value) > 500:
        return False
    try:
        parsed = urlparse(value.strip())
    except ValueError:
        return False
    return value.strip() if parsed.scheme in {'http', 'https'} and parsed.netloc else False


def _parse_datetime(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except ValueError:
        return None
    if parsed.tzinfo:
        return parsed.astimezone(timezone.utc).replace(tzinfo=None)
    return parsed


def _safe_event(event):
    return {
        'id': event.id,
        'title': event.title,
        'category': event.category,
        'event_date': event.event_date,
        'time_str': event.time_str,
        'venue': event.venue,
        'description': event.description,
        'objectives': event.objectives,
        'poster_url': event.poster_url,
    }


def _safe_opportunity(opportunity):
    return {
        'id': opportunity.id,
        'title': opportunity.title,
        'organization': opportunity.organization,
        'category': opportunity.category,
        'description': opportunity.description,
        'eligibility': opportunity.eligibility,
        'deadline': opportunity.deadline.isoformat() if opportunity.deadline else None,
        'application_url': opportunity.application_url,
    }


def _safe_course(course):
    outcomes = CourseOutcome.query.filter_by(course_id=course.id).order_by(CourseOutcome.code).all()
    output = []
    for outcome in outcomes:
        approved = CourseOutcomeAttainment.query.filter_by(
            course_outcome_id=outcome.id,
            status=VerificationStatus.APPROVED,
        ).order_by(CourseOutcomeAttainment.academic_term).all()
        output.append({
            'id': outcome.id,
            'code': outcome.code,
            'description': outcome.description,
            'program_outcomes': [
                mapping.po_code
                for mapping in CourseOutcomeMapping.query.filter_by(course_outcome_id=outcome.id).order_by(
                    CourseOutcomeMapping.po_code
                ).all()
            ],
            'attainments': [{
                'academic_term': item.academic_term,
                'attainment_percent': item.attainment_percent,
            } for item in approved],
        })
    return {
        'id': course.id,
        'code': course.code,
        'title': course.title,
        'semester': course.semester,
        'outcomes': output,
    }


def _booking_dict(booking):
    return {
        'id': booking.id,
        'resource_id': booking.resource_id,
        'resource_name': booking.resource.name,
        'purpose': booking.purpose,
        'starts_at': booking.starts_at.isoformat() + 'Z',
        'ends_at': booking.ends_at.isoformat() + 'Z',
        'status': booking.status,
        'requester_name': booking.user.full_name,
    }


def _ticket_dict(ticket):
    return {
        'id': ticket.id,
        'category': ticket.category,
        'subject': ticket.subject,
        'description': ticket.description,
        'status': ticket.status,
        'resolution': ticket.resolution,
        'requester_name': ticket.user.full_name,
        'created_at': ticket.created_at.isoformat(),
        'updated_at': ticket.updated_at.isoformat(),
    }


@campus_bp.route('/showcase', methods=['GET'])
def public_project_showcase():
    projects = Project.query.join(
        ProjectShowcase, ProjectShowcase.project_id == Project.id
    ).filter(
        ProjectShowcase.status == VerificationStatus.APPROVED,
        Project.verification_status == VerificationStatus.APPROVED,
    ).order_by(Project.created_at.desc()).all()
    data = []
    for project in projects:
        showcase = ProjectShowcase.query.filter_by(project_id=project.id).one()
        github_url = _http_url(project.github_url)
        live_demo_url = _http_url(project.live_demo_url)
        item = {
            'id': project.id,
            'title': project.title,
            'description': project.description,
            'technologies': project.technologies,
            'github_url': github_url if github_url is not False else None,
            'live_demo_url': live_demo_url if live_demo_url is not False else None,
        }
        if showcase.show_author:
            item['author'] = project.student.user.full_name
        data.append(item)
    return jsonify({'success': True, 'data': data})


@campus_bp.route('/showcase/mine', methods=['GET'])
@require_role([UserRole.STUDENT])
def my_showcase_requests():
    profile = request.current_user.student_profile
    if not profile:
        return jsonify({'error': 'Student profile not found.'}), 404
    projects = Project.query.filter_by(student_profile_id=profile.id).all()
    showcase_by_project = {
        item.project_id: item
        for item in ProjectShowcase.query.filter(
            ProjectShowcase.project_id.in_([project.id for project in projects])
        ).all()
    } if projects else {}
    return jsonify({
        'success': True,
        'data': [{
            'project_id': project.id,
            'title': project.title,
            'project_status': project.verification_status,
            'showcase_status': showcase_by_project[project.id].status if project.id in showcase_by_project else None,
            'show_author': showcase_by_project[project.id].show_author if project.id in showcase_by_project else None,
        } for project in projects],
    })


@campus_bp.route('/showcase', methods=['POST'])
@require_role([UserRole.STUDENT])
def request_project_showcase():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    project_id = data.get('project_id')
    if not profile or not _is_integer(project_id):
        return jsonify({'error': 'A valid project ID and student profile are required.'}), 400
    project = Project.query.filter_by(id=project_id, student_profile_id=profile.id).first()
    if not project or project.verification_status != VerificationStatus.APPROVED:
        return jsonify({'error': 'Only your verified projects can be submitted to the showcase.'}), 400
    if not isinstance(data.get('show_author', False), bool):
        return jsonify({'error': 'Author visibility consent must be true or false.'}), 400
    if ProjectShowcase.query.filter_by(project_id=project.id).first():
        return jsonify({'error': 'This project already has a showcase request.'}), 409
    showcase = ProjectShowcase(project_id=project.id, show_author=data.get('show_author', False))
    db.session.add(showcase)
    db.session.commit()
    log_audit('Request Project Showcase', 'Project Showcase', f'Project {project.id} requested for showcase.', user=user)
    return jsonify({'success': True, 'status': showcase.status}), 201


@campus_bp.route('/showcase/requests', methods=['GET'])
@require_role(STAFF_ROLES)
def list_showcase_requests():
    requests = ProjectShowcase.query.order_by(ProjectShowcase.created_at.desc()).all()
    return jsonify({'success': True, 'data': [{
        'id': item.id,
        'project_id': item.project_id,
        'project_title': item.project.title,
        'student_name': item.project.student.user.full_name,
        'show_author': item.show_author,
        'status': item.status,
    } for item in requests]})


@campus_bp.route('/showcase/requests/<int:request_id>', methods=['PATCH'])
@require_role(STAFF_ROLES)
def review_showcase_request(request_id):
    item = db.session.get(ProjectShowcase, request_id)
    if not item:
        return jsonify({'error': 'Showcase request not found.'}), 404
    status = (request.get_json() or {}).get('status')
    if status not in {VerificationStatus.APPROVED, VerificationStatus.REJECTED}:
        return jsonify({'error': 'Status must be Approved or Rejected.'}), 400
    if status == VerificationStatus.APPROVED and item.project.verification_status != VerificationStatus.APPROVED:
        return jsonify({'error': 'The project must be verified before showcase approval.'}), 400
    item.status = status
    item.reviewed_by_user_id = request.current_user.id
    item.reviewed_at = datetime.utcnow()
    db.session.commit()
    log_audit('Review Project Showcase', 'Project Showcase', f'Request {item.id} marked {status}.')
    return jsonify({'success': True, 'status': item.status})


@campus_bp.route('/events', methods=['GET'])
def list_campus_events():
    events = Event.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).order_by(Event.event_date.asc()).all()
    upcoming = []
    for event in events:
        try:
            event_day = date.fromisoformat(event.event_date[:10])
        except ValueError:
            continue
        if event_day >= date.today():
            upcoming.append(_safe_event(event))
    return jsonify({'success': True, 'data': upcoming})


@campus_bp.route('/events/<int:event_id>/register', methods=['POST'])
@require_role([UserRole.STUDENT])
def register_for_event(event_id):
    user = request.current_user
    profile = user.student_profile
    event = Event.query.filter_by(
        id=event_id,
        verification_status=VerificationStatus.APPROVED,
    ).first()
    if not profile:
        return jsonify({'error': 'Student profile not found.'}), 404
    if not event:
        return jsonify({'error': 'Approved event not found.'}), 404
    try:
        event_day = date.fromisoformat(event.event_date[:10])
    except ValueError:
        return jsonify({'error': 'Event date is invalid; registration is unavailable.'}), 400
    if event_day < date.today():
        return jsonify({'error': 'Registration is closed for past events.'}), 409
    if EventRegistration.query.filter_by(event_id=event.id, student_profile_id=profile.id).first():
        return jsonify({'error': 'You are already registered for this event.'}), 409
    db.session.add(EventRegistration(event_id=event.id, student_profile_id=profile.id))
    db.session.commit()
    log_audit('Register for Event', 'Event Registration', f'Registered for event {event.id}.', user=user)
    return jsonify({'success': True, 'message': 'Event registration confirmed.'}), 201


@campus_bp.route('/events/reminders', methods=['GET'])
@require_role([UserRole.STUDENT])
def event_reminders():
    profile = request.current_user.student_profile
    if not profile:
        return jsonify({'error': 'Student profile not found.'}), 404
    registrations = EventRegistration.query.filter_by(student_profile_id=profile.id).all()
    cutoff = (date.today() + timedelta(days=7)).isoformat()
    reminders = []
    for registration in registrations:
        event = registration.event
        try:
            event_day = date.fromisoformat(event.event_date[:10])
        except ValueError:
            continue
        if date.today() <= event_day <= date.fromisoformat(cutoff):
            reminders.append(_safe_event(event))
    applications = OpportunityApplication.query.filter_by(user_id=request.current_user.id).all()
    for application in applications:
        opportunity = application.opportunity
        if opportunity.deadline and date.today() <= opportunity.deadline <= date.today() + timedelta(days=7):
            reminders.append({
                'id': opportunity.id,
                'kind': 'Opportunity deadline',
                'title': opportunity.title,
                'event_date': opportunity.deadline.isoformat(),
            })
    return jsonify({'success': True, 'data': reminders})


@campus_bp.route('/opportunities', methods=['GET'])
def list_opportunities():
    today = date.today()
    opportunities = Opportunity.query.filter_by(status=VerificationStatus.APPROVED).filter(
        or_(Opportunity.deadline.is_(None), Opportunity.deadline >= today)
    ).order_by(Opportunity.deadline.asc()).all()
    return jsonify({'success': True, 'data': [_safe_opportunity(item) for item in opportunities]})


@campus_bp.route('/opportunities', methods=['POST'])
@require_role(EVENT_MANAGERS)
def create_opportunity():
    user = request.current_user
    data = request.get_json() or {}
    title = _text(data, 'title', 150)
    organization = _text(data, 'organization', 120)
    category = _text(data, 'category', 40)
    description = _text(data, 'description', 4000)
    eligibility = _text(data, 'eligibility', 500, required=False)
    if not title or not organization or not description or category not in OPPORTUNITY_CATEGORIES:
        return jsonify({'error': 'Title, organization, description, and a valid category are required.'}), 400
    deadline = None
    if data.get('deadline'):
        try:
            deadline = date.fromisoformat(data['deadline'])
        except (TypeError, ValueError):
            return jsonify({'error': 'Deadline must use YYYY-MM-DD format.'}), 400
    application_url = _http_url(data.get('application_url'))
    if application_url is False:
        return jsonify({'error': 'Application URL must be a valid HTTP or HTTPS link.'}), 400
    opportunity = Opportunity(
        title=title,
        organization=organization,
        category=category,
        description=description,
        eligibility=eligibility,
        deadline=deadline,
        application_url=application_url,
        status=VerificationStatus.APPROVED if user.role == UserRole.HOD else VerificationStatus.SUBMITTED,
        created_by_user_id=user.id,
    )
    db.session.add(opportunity)
    db.session.commit()
    log_audit('Create Opportunity', 'Opportunity', f'Created {title}.', user=user)
    return jsonify({'success': True, 'opportunity': _safe_opportunity(opportunity), 'status': opportunity.status}), 201


@campus_bp.route('/opportunities/manage', methods=['GET'])
@require_role(STAFF_ROLES)
def list_opportunities_for_review():
    opportunities = Opportunity.query.order_by(Opportunity.created_at.desc()).all()
    return jsonify({'success': True, 'data': [{
        **_safe_opportunity(item),
        'status': item.status,
    } for item in opportunities]})


@campus_bp.route('/opportunities/<int:opportunity_id>/review', methods=['PATCH'])
@require_role(STAFF_ROLES)
def review_opportunity(opportunity_id):
    user = request.current_user
    opportunity = db.session.get(Opportunity, opportunity_id)
    if not opportunity:
        return jsonify({'error': 'Opportunity not found.'}), 404
    status = (request.get_json() or {}).get('status')
    if status not in {VerificationStatus.APPROVED, VerificationStatus.REJECTED}:
        return jsonify({'error': 'Status must be Approved or Rejected.'}), 400
    opportunity.status = status
    db.session.commit()
    log_audit('Review Opportunity', 'Opportunity', f'Opportunity {opportunity.id} marked {status}.', user=user)
    return jsonify({'success': True, 'status': opportunity.status})


@campus_bp.route('/opportunities/<int:opportunity_id>/apply', methods=['POST'])
@require_role([UserRole.STUDENT])
def apply_for_opportunity(opportunity_id):
    user = request.current_user
    opportunity = Opportunity.query.filter_by(
        id=opportunity_id,
        status=VerificationStatus.APPROVED,
    ).first()
    if not user.student_profile:
        return jsonify({'error': 'Student profile not found.'}), 404
    if not opportunity or (opportunity.deadline and opportunity.deadline < date.today()):
        return jsonify({'error': 'Open opportunity not found.'}), 404
    if OpportunityApplication.query.filter_by(opportunity_id=opportunity.id, user_id=user.id).first():
        return jsonify({'error': 'You have already applied for this opportunity.'}), 409
    db.session.add(OpportunityApplication(opportunity_id=opportunity.id, user_id=user.id))
    db.session.commit()
    log_audit('Apply for Opportunity', 'Opportunity Application', f'Applied to opportunity {opportunity.id}.', user=user)
    return jsonify({'success': True, 'message': 'Application recorded.'}), 201


@campus_bp.route('/mentorship/mentors', methods=['GET'])
@require_role([UserRole.STUDENT])
def list_mentors():
    profiles = AlumniMentorProfile.query.filter_by(
        status=VerificationStatus.APPROVED,
        opted_in=True,
        is_accepting_requests=True,
    ).all()
    mentors = []
    for mentor in profiles:
        active_requests = MentorshipRequest.query.filter(
            MentorshipRequest.mentor_profile_id == mentor.id,
            MentorshipRequest.status.in_(['Pending', 'Accepted']),
        ).count()
        if active_requests >= mentor.capacity:
            continue
        alumni = mentor.alumni_profile
        mentors.append({
            'id': mentor.id,
            'name': alumni.user.full_name,
            'company': alumni.current_company,
            'job_role': alumni.current_job_role,
            'industry': alumni.industry,
            'graduation_year': alumni.graduation_year,
            'bio': mentor.bio,
            'expertise': mentor.expertise,
        })
    return jsonify({'success': True, 'data': mentors})


@campus_bp.route('/mentorship/profile', methods=['POST'])
@require_role([UserRole.ALUMNI])
def save_mentor_profile():
    user = request.current_user
    alumni = user.alumni_profile
    data = request.get_json() or {}
    if not alumni or alumni.verification_status != VerificationStatus.APPROVED:
        return jsonify({'error': 'A verified alumni profile is required to offer mentorship.'}), 403
    opted_in = data.get('opted_in')
    accepting = data.get('is_accepting_requests')
    if not isinstance(opted_in, bool) or not isinstance(accepting, bool):
        return jsonify({'error': 'Profile visibility consent and request availability must be true or false.'}), 400
    mentor = AlumniMentorProfile.query.filter_by(alumni_profile_id=alumni.id).first()
    if not opted_in:
        if not mentor:
            return jsonify({'error': 'No mentor profile is available to withdraw.'}), 404
        mentor.opted_in = False
        mentor.is_accepting_requests = False
        mentor.status = 'Withdrawn'
        mentor.reviewed_by_user_id = None
        mentor.reviewed_at = None
        db.session.commit()
        log_audit('Withdraw Mentor Profile', 'Alumni Mentorship', f'Alumni profile {alumni.id} withdrew.', user=user)
        return jsonify({'success': True, 'status': mentor.status})
    bio = _text(data, 'bio', 1000)
    expertise = _text(data, 'expertise', 500)
    capacity = data.get('capacity', 3)
    if not bio or not expertise or not _is_integer(capacity) or not 1 <= capacity <= 10:
        return jsonify({'error': 'Provide a bio, expertise, and a capacity between 1 and 10.'}), 400
    if mentor is None:
        mentor = AlumniMentorProfile(alumni_profile_id=alumni.id)
        db.session.add(mentor)
    mentor.bio = bio
    mentor.expertise = expertise
    mentor.capacity = capacity
    mentor.opted_in = True
    mentor.is_accepting_requests = accepting
    mentor.status = VerificationStatus.SUBMITTED
    mentor.reviewed_by_user_id = None
    mentor.reviewed_at = None
    db.session.commit()
    log_audit('Submit Mentor Profile', 'Alumni Mentorship', f'Alumni profile {alumni.id} submitted.', user=user)
    return jsonify({'success': True, 'status': mentor.status}), 201


@campus_bp.route('/mentorship/profiles', methods=['GET'])
@require_role(STAFF_ROLES)
def list_mentor_profiles_for_review():
    mentors = AlumniMentorProfile.query.order_by(AlumniMentorProfile.created_at.desc()).all()
    return jsonify({'success': True, 'data': [{
        'id': mentor.id,
        'name': mentor.alumni_profile.user.full_name,
        'expertise': mentor.expertise,
        'status': mentor.status,
    } for mentor in mentors]})


@campus_bp.route('/mentorship/profiles/<int:mentor_id>/review', methods=['PATCH'])
@require_role(STAFF_ROLES)
def review_mentor_profile(mentor_id):
    user = request.current_user
    mentor = db.session.get(AlumniMentorProfile, mentor_id)
    if not mentor:
        return jsonify({'error': 'Mentor profile not found.'}), 404
    status = (request.get_json() or {}).get('status')
    if status not in {VerificationStatus.APPROVED, VerificationStatus.REJECTED}:
        return jsonify({'error': 'Status must be Approved or Rejected.'}), 400
    mentor.status = status
    mentor.reviewed_by_user_id = request.current_user.id
    mentor.reviewed_at = datetime.utcnow()
    db.session.commit()
    log_audit('Review Mentor Profile', 'Alumni Mentorship', f'Mentor profile {mentor.id} marked {status}.', user=user)
    return jsonify({'success': True, 'status': mentor.status})


@campus_bp.route('/mentorship/requests', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.ALUMNI])
def list_mentorship_requests():
    user = request.current_user
    if user.role == UserRole.STUDENT:
        if not user.student_profile:
            return jsonify({'error': 'Student profile not found.'}), 404
        query = MentorshipRequest.query.filter_by(student_profile_id=user.student_profile.id)
    else:
        if not user.alumni_profile:
            return jsonify({'error': 'Alumni profile not found.'}), 404
        mentor = AlumniMentorProfile.query.filter_by(alumni_profile_id=user.alumni_profile.id).first()
        query = MentorshipRequest.query.filter_by(mentor_profile_id=mentor.id) if mentor else MentorshipRequest.query.filter_by(id=-1)
    items = query.order_by(MentorshipRequest.created_at.desc()).all()
    return jsonify({'success': True, 'data': [{
        'id': item.id,
        'mentor_name': item.mentor_profile.alumni_profile.user.full_name,
        'student_name': item.student_profile.user.full_name,
        'topic': item.topic,
        'message': item.message,
        'status': item.status,
        'response': item.response,
        'created_at': item.created_at.isoformat(),
    } for item in items]})


@campus_bp.route('/mentorship/requests', methods=['POST'])
@require_role([UserRole.STUDENT])
def create_mentorship_request():
    user = request.current_user
    profile = user.student_profile
    data = request.get_json() or {}
    mentor_id = data.get('mentor_id')
    topic = _text(data, 'topic', 150)
    message = _text(data, 'message', 1000)
    if not profile or not _is_integer(mentor_id) or not topic or not message:
        return jsonify({'error': 'Mentor, topic, and message are required.'}), 400
    mentor = AlumniMentorProfile.query.filter_by(
        id=mentor_id,
        status=VerificationStatus.APPROVED,
        opted_in=True,
        is_accepting_requests=True,
    ).first()
    if not mentor:
        return jsonify({'error': 'Mentor is unavailable.'}), 404
    active_requests = MentorshipRequest.query.filter(
        MentorshipRequest.mentor_profile_id == mentor.id,
        MentorshipRequest.status.in_(['Pending', 'Accepted']),
    ).count()
    if active_requests >= mentor.capacity:
        return jsonify({'error': 'This mentor is at capacity.'}), 409
    duplicate = MentorshipRequest.query.filter(
        MentorshipRequest.mentor_profile_id == mentor.id,
        MentorshipRequest.student_profile_id == profile.id,
        MentorshipRequest.status.in_(['Pending', 'Accepted']),
    ).first()
    if duplicate:
        return jsonify({'error': 'You already have an active request with this mentor.'}), 409
    item = MentorshipRequest(
        mentor_profile_id=mentor.id,
        student_profile_id=profile.id,
        topic=topic,
        message=message,
    )
    db.session.add(item)
    db.session.commit()
    log_audit('Request Alumni Mentorship', 'Mentorship Request', f'Request {item.id} submitted.', user=user)
    return jsonify({'success': True, 'status': item.status}), 201


@campus_bp.route('/mentorship/requests/<int:request_id>', methods=['PATCH'])
@require_role([UserRole.ALUMNI])
def respond_to_mentorship_request(request_id):
    user = request.current_user
    mentor = AlumniMentorProfile.query.filter_by(alumni_profile_id=user.alumni_profile.id).first()
    item = db.session.get(MentorshipRequest, request_id)
    if not mentor or not item or item.mentor_profile_id != mentor.id:
        return jsonify({'error': 'Mentorship request not found.'}), 404
    data = request.get_json() or {}
    status = data.get('status')
    response = _text(data, 'response', 1000, required=False)
    if status not in {'Accepted', 'Declined'}:
        return jsonify({'error': 'Status must be Accepted or Declined.'}), 400
    item.status = status
    item.response = response or None
    db.session.commit()
    log_audit('Respond to Mentorship Request', 'Alumni Mentorship', f'Request {item.id} marked {status}.', user=user)
    return jsonify({'success': True, 'status': item.status})


@campus_bp.route('/outcomes', methods=['GET'])
def list_course_outcomes():
    courses = Course.query.order_by(Course.semester, Course.code).all()
    courses_data = [_safe_course(course) for course in courses]
    outcome_by_id = {
        outcome.id: outcome
        for outcome in CourseOutcome.query.all()
    }
    po_values = {}
    for outcome_id, outcome in outcome_by_id.items():
        approved = CourseOutcomeAttainment.query.filter_by(
            course_outcome_id=outcome_id,
            status=VerificationStatus.APPROVED,
        ).all()
        if not approved:
            continue
        mappings = CourseOutcomeMapping.query.filter_by(course_outcome_id=outcome_id).all()
        for mapping in mappings:
            po_values.setdefault(mapping.po_code, []).extend(
                item.attainment_percent for item in approved
            )
    po_attainment = [{
        'po_code': code,
        'average_attainment_percent': round(sum(values) / len(values), 2),
        'approved_records': len(values),
    } for code, values in sorted(po_values.items())]
    return jsonify({'success': True, 'courses': courses_data, 'program_outcomes': po_attainment})


@campus_bp.route('/outcomes/courses', methods=['POST'])
@require_role(STAFF_ROLES)
def create_course_outcomes():
    user = request.current_user
    data = request.get_json() or {}
    code = _text(data, 'code', 30)
    title = _text(data, 'title', 150)
    semester = data.get('semester')
    outcomes = data.get('outcomes')
    if not code or not title or not _is_integer(semester) or not 1 <= semester <= 8:
        return jsonify({'error': 'Course code, title, and semester (1-8) are required.'}), 400
    if not isinstance(outcomes, list) or not outcomes:
        return jsonify({'error': 'At least one course outcome is required.'}), 400
    if Course.query.filter_by(code=code.upper()).first():
        return jsonify({'error': 'A course with this code already exists.'}), 409
    normalized = []
    seen_codes = set()
    for item in outcomes:
        if not isinstance(item, dict):
            return jsonify({'error': 'Each course outcome must be an object.'}), 400
        outcome_code = _text(item, 'code', 20)
        description = _text(item, 'description', 1000)
        po_codes = item.get('program_outcomes')
        if not outcome_code or not description or not isinstance(po_codes, list) or not po_codes:
            return jsonify({'error': 'Each outcome requires a code, description, and mapped POs.'}), 400
        if outcome_code.upper() in seen_codes or any(po not in PROGRAM_OUTCOMES for po in po_codes):
            return jsonify({'error': 'Outcome codes must be unique and PO mappings must be PO1-PO12.'}), 400
        seen_codes.add(outcome_code.upper())
        normalized.append((outcome_code.upper(), description, sorted(set(po_codes))))
    course = Course(code=code.upper(), title=title, semester=semester, created_by_user_id=user.id)
    db.session.add(course)
    db.session.flush()
    for outcome_code, description, po_codes in normalized:
        outcome = CourseOutcome(course_id=course.id, code=outcome_code, description=description)
        db.session.add(outcome)
        db.session.flush()
        db.session.add_all([
            CourseOutcomeMapping(course_outcome_id=outcome.id, po_code=po_code)
            for po_code in po_codes
        ])
    db.session.commit()
    log_audit('Create Course Outcomes', 'Course Outcome Tracking', f'Course {course.code} created.', user=user)
    return jsonify({'success': True, 'course': _safe_course(course)}), 201


@campus_bp.route('/outcomes/attainment', methods=['POST'])
@require_role(STAFF_ROLES)
def submit_course_attainment():
    user = request.current_user
    data = request.get_json() or {}
    outcome_id = data.get('course_outcome_id')
    term = _text(data, 'academic_term', 30)
    attainment = data.get('attainment_percent')
    if not _is_integer(outcome_id) or not term or isinstance(attainment, bool) or not isinstance(attainment, (float, int)) or not 0 <= attainment <= 100:
        return jsonify({'error': 'A valid outcome, academic term, and attainment from 0 to 100 are required.'}), 400
    if not db.session.get(CourseOutcome, outcome_id):
        return jsonify({'error': 'Course outcome not found.'}), 404
    if CourseOutcomeAttainment.query.filter_by(course_outcome_id=outcome_id, academic_term=term).first():
        return jsonify({'error': 'Attainment for this outcome and term already exists.'}), 409
    item = CourseOutcomeAttainment(
        course_outcome_id=outcome_id,
        academic_term=term,
        attainment_percent=float(attainment),
        submitted_by_user_id=user.id,
    )
    db.session.add(item)
    db.session.commit()
    log_audit('Submit Course Attainment', 'Course Outcome Tracking', f'Attainment {item.id} submitted.', user=user)
    return jsonify({'success': True, 'status': item.status}), 201


@campus_bp.route('/outcomes/attainment/pending', methods=['GET'])
@require_role([UserRole.HOD])
def list_pending_course_attainments():
    items = CourseOutcomeAttainment.query.filter_by(
        status=VerificationStatus.SUBMITTED
    ).order_by(CourseOutcomeAttainment.created_at.asc()).all()
    return jsonify({'success': True, 'data': [{
        'id': item.id,
        'course_code': item.outcome.course.code,
        'course_title': item.outcome.course.title,
        'outcome_code': item.outcome.code,
        'academic_term': item.academic_term,
        'attainment_percent': item.attainment_percent,
        'submitted_by': item.submitted_by.full_name,
    } for item in items]})


@campus_bp.route('/outcomes/attainment/<int:attainment_id>/review', methods=['PATCH'])
@require_role([UserRole.HOD])
def review_course_attainment(attainment_id):
    user = request.current_user
    item = db.session.get(CourseOutcomeAttainment, attainment_id)
    if not item:
        return jsonify({'error': 'Attainment record not found.'}), 404
    status = (request.get_json() or {}).get('status')
    if status not in {VerificationStatus.APPROVED, VerificationStatus.REJECTED}:
        return jsonify({'error': 'Status must be Approved or Rejected.'}), 400
    item.status = status
    item.reviewed_by_user_id = request.current_user.id
    item.reviewed_at = datetime.utcnow()
    db.session.commit()
    log_audit('Review Course Attainment', 'Course Outcome Tracking', f'Attainment {item.id} marked {status}.', user=user)
    return jsonify({'success': True, 'status': item.status})


@campus_bp.route('/labs/resources', methods=['GET'])
def list_lab_resources():
    resources = LabResource.query.filter_by(is_active=True).order_by(LabResource.name).all()
    return jsonify({'success': True, 'data': [{
        'id': item.id,
        'name': item.name,
        'location': item.location,
        'description': item.description,
        'capacity': item.capacity,
    } for item in resources]})


@campus_bp.route('/labs/resources', methods=['POST'])
@require_role(STAFF_ROLES)
def create_lab_resource():
    user = request.current_user
    data = request.get_json() or {}
    name = _text(data, 'name', 120)
    location = _text(data, 'location', 150)
    description = _text(data, 'description', 500, required=False)
    capacity = data.get('capacity')
    if not name or not location or not _is_integer(capacity) or capacity < 1:
        return jsonify({'error': 'Name, location, and a positive capacity are required.'}), 400
    resource = LabResource(
        name=name,
        location=location,
        description=description,
        capacity=capacity,
        created_by_user_id=user.id,
    )
    db.session.add(resource)
    db.session.commit()
    log_audit('Create Lab Resource', 'Lab Booking', f'Resource {resource.name} created.', user=user)
    return jsonify({'success': True, 'id': resource.id}), 201


@campus_bp.route('/labs/bookings', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def list_lab_bookings():
    user = request.current_user
    query = LabBooking.query
    if user.role == UserRole.STUDENT:
        query = query.filter_by(user_id=user.id)
    bookings = query.order_by(LabBooking.starts_at.desc()).limit(100).all()
    return jsonify({'success': True, 'data': [_booking_dict(item) for item in bookings]})


@campus_bp.route('/labs/bookings', methods=['POST'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def create_lab_booking():
    user = request.current_user
    data = request.get_json() or {}
    resource_id = data.get('resource_id')
    purpose = _text(data, 'purpose', 500)
    starts_at = _parse_datetime(data.get('starts_at'))
    ends_at = _parse_datetime(data.get('ends_at'))
    resource = db.session.get(LabResource, resource_id) if _is_integer(resource_id) else None
    if not resource or not resource.is_active or not purpose or not starts_at or not ends_at:
        return jsonify({'error': 'Choose an active lab resource, enter a purpose, and provide valid start/end times.'}), 400
    if starts_at <= datetime.utcnow() or ends_at <= starts_at or ends_at - starts_at > timedelta(hours=8):
        return jsonify({'error': 'Bookings must be in the future, last no more than 8 hours, and end after they start.'}), 400
    conflict = LabBooking.query.filter(
        LabBooking.resource_id == resource.id,
        LabBooking.status.in_(['Pending', 'Approved']),
        LabBooking.starts_at < ends_at,
        LabBooking.ends_at > starts_at,
    ).first()
    if conflict:
        return jsonify({'error': 'That lab already has a pending or approved booking during this time.'}), 409
    booking = LabBooking(
        resource_id=resource.id,
        user_id=user.id,
        purpose=purpose,
        starts_at=starts_at,
        ends_at=ends_at,
    )
    db.session.add(booking)
    db.session.commit()
    log_audit('Request Lab Booking', 'Lab Booking', f'Booking {booking.id} requested.', user=user)
    return jsonify({'success': True, 'booking': _booking_dict(booking)}), 201


@campus_bp.route('/labs/bookings/<int:booking_id>', methods=['PATCH'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def update_lab_booking(booking_id):
    user = request.current_user
    booking = db.session.get(LabBooking, booking_id)
    if not booking:
        return jsonify({'error': 'Lab booking not found.'}), 404
    status = (request.get_json() or {}).get('status')
    if status == 'Cancelled' and booking.user_id == user.id and booking.status == 'Pending':
        booking.status = status
        db.session.commit()
        log_audit('Cancel Lab Booking', 'Lab Booking', f'Booking {booking.id} cancelled.', user=user)
        return jsonify({'success': True, 'status': booking.status})
    if user.role not in STAFF_ROLES or status not in {'Approved', 'Rejected'}:
        return jsonify({'error': 'Only staff may approve or reject bookings; owners may cancel pending bookings.'}), 403
    if status == 'Approved':
        conflict = LabBooking.query.filter(
            LabBooking.id != booking.id,
            LabBooking.resource_id == booking.resource_id,
            LabBooking.status == 'Approved',
            LabBooking.starts_at < booking.ends_at,
            LabBooking.ends_at > booking.starts_at,
        ).first()
        if conflict:
            return jsonify({'error': 'Another approved booking overlaps this time slot.'}), 409
    booking.status = status
    booking.reviewed_by_user_id = user.id
    booking.reviewed_at = datetime.utcnow()
    db.session.commit()
    log_audit('Review Lab Booking', 'Lab Booking', f'Booking {booking.id} marked {status}.', user=user)
    return jsonify({'success': True, 'status': booking.status})


@campus_bp.route('/support/tickets', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def list_support_tickets():
    user = request.current_user
    query = SupportTicket.query
    if user.role == UserRole.STUDENT:
        query = query.filter_by(user_id=user.id)
    tickets = query.order_by(SupportTicket.created_at.desc()).limit(100).all()
    return jsonify({'success': True, 'data': [_ticket_dict(item) for item in tickets]})


@campus_bp.route('/support/tickets', methods=['POST'])
@require_role([UserRole.STUDENT])
def create_support_ticket():
    user = request.current_user
    data = request.get_json() or {}
    category = _text(data, 'category', 40)
    subject = _text(data, 'subject', 150)
    description = _text(data, 'description', 2000)
    if category not in SUPPORT_CATEGORIES or not subject or not description:
        return jsonify({'error': 'Choose a valid category and provide a subject and description.'}), 400
    ticket = SupportTicket(
        user_id=user.id,
        category=category,
        subject=subject,
        description=description,
    )
    db.session.add(ticket)
    db.session.commit()
    log_audit('Create Support Ticket', 'Student Support', f'Ticket {ticket.id} created.', user=user)
    return jsonify({'success': True, 'ticket': _ticket_dict(ticket)}), 201


@campus_bp.route('/support/tickets/<int:ticket_id>', methods=['PATCH'])
@require_role(STAFF_ROLES)
def update_support_ticket(ticket_id):
    ticket = db.session.get(SupportTicket, ticket_id)
    if not ticket:
        return jsonify({'error': 'Support ticket not found.'}), 404
    data = request.get_json() or {}
    status = data.get('status')
    resolution = _text(data, 'resolution', 1000, required=False)
    if status not in {'In Progress', 'Resolved', 'Closed'}:
        return jsonify({'error': 'Status must be In Progress, Resolved, or Closed.'}), 400
    ticket.status = status
    ticket.resolution = resolution or None
    ticket.assigned_to_user_id = request.current_user.id
    db.session.commit()
    log_audit('Update Support Ticket', 'Student Support', f'Ticket {ticket.id} marked {status}.')
    return jsonify({'success': True, 'ticket': _ticket_dict(ticket)})


@campus_bp.route('/attendance/subject', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def subject_attendance():
    user = request.current_user
    if user.role == UserRole.STUDENT:
        profile = user.student_profile
        if not profile:
            return jsonify({'success': True, 'data': []})
        records = SubjectAttendance.query.filter_by(student_profile_id=profile.id).all()
    else:
        records = SubjectAttendance.query.limit(1000).all()
    data = [{
        'id': item.id,
        'student_profile_id': item.student_profile_id,
        'course_code': item.course_code,
        'subject_name': item.subject_name,
        'academic_term': item.academic_term,
        'conducted_classes': item.conducted_classes,
        'attended_classes': item.attended_classes,
        'attendance_percent': round(item.attended_classes * 100 / item.conducted_classes, 2) if item.conducted_classes else 0,
    } for item in records]
    return jsonify({'success': True, 'data': data})


@campus_bp.route('/attendance/subject', methods=['POST'])
@require_role(STAFF_ROLES)
def record_subject_attendance():
    data = request.get_json() or {}
    profile = db.session.get(StudentProfile, data.get('student_profile_id'))
    conducted = data.get('conducted_classes')
    attended = data.get('attended_classes')
    if not profile or not isinstance(conducted, int) or not isinstance(attended, int) or conducted < 1 or attended < 0 or attended > conducted:
        return jsonify({'error': 'Provide a valid student and attendance counts.'}), 400
    course_code = _text(data, 'course_code', 30)
    subject_name = _text(data, 'subject_name', 150)
    academic_term = _text(data, 'academic_term', 30)
    if not course_code or not subject_name or not academic_term:
        return jsonify({'error': 'Course code, subject name, and academic term are required.'}), 400
    record = SubjectAttendance.query.filter_by(
        student_profile_id=profile.id,
        course_code=course_code,
        academic_term=academic_term,
    ).first()
    if not record:
        record = SubjectAttendance(student_profile_id=profile.id, course_code=course_code,
                                   subject_name=subject_name, academic_term=academic_term,
                                   recorded_by_user_id=request.current_user.id)
        db.session.add(record)
    record.subject_name = subject_name
    record.conducted_classes = conducted
    record.attended_classes = attended
    db.session.commit()
    log_audit('Record Attendance', 'Subject Attendance', f'{profile.usn}: {course_code} {attended}/{conducted}', user=request.current_user)
    return jsonify({'success': True, 'id': record.id}), 201


@campus_bp.route('/timetable', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def timetable():
    user = request.current_user
    query = TimetableEntry.query
    if user.role == UserRole.STUDENT and user.student_profile:
        query = query.filter_by(semester=user.student_profile.semester)
    entries = query.order_by(TimetableEntry.day, TimetableEntry.starts_at).all()
    return jsonify({'success': True, 'data': [{
        'id': item.id, 'semester': item.semester, 'section': item.section,
        'day': item.day, 'starts_at': item.starts_at, 'ends_at': item.ends_at,
        'course_code': item.course_code, 'course_title': item.course_title,
        'room': item.room, 'faculty_name': item.faculty_name,
    } for item in entries]})


@campus_bp.route('/timetable', methods=['POST'])
@require_role([UserRole.HOD])
def create_timetable_entry():
    data = request.get_json() or {}
    values = {key: data.get(key) for key in ('semester', 'section', 'day', 'starts_at', 'ends_at', 'course_code', 'course_title', 'room')}
    if not all(values[key] for key in values):
        return jsonify({'error': 'Complete timetable fields are required.'}), 400
    entry = TimetableEntry(**values, faculty_name=data.get('faculty_name'), created_by_user_id=request.current_user.id)
    db.session.add(entry)
    db.session.commit()
    return jsonify({'success': True, 'id': entry.id}), 201


@campus_bp.route('/examinations', methods=['GET'])
@require_role([UserRole.STUDENT, UserRole.FACULTY, UserRole.HOD])
def examinations():
    user = request.current_user
    query = Examination.query
    if user.role == UserRole.STUDENT and user.student_profile:
        query = query.filter_by(semester=user.student_profile.semester)
    items = query.order_by(Examination.exam_date, Examination.starts_at).all()
    return jsonify({'success': True, 'data': [{
        'id': item.id, 'title': item.title, 'course_code': item.course_code,
        'semester': item.semester, 'exam_date': item.exam_date,
        'starts_at': item.starts_at, 'room': item.room,
    } for item in items]})


@campus_bp.route('/examinations', methods=['POST'])
@require_role([UserRole.HOD])
def create_examination():
    data = request.get_json() or {}
    required = ('title', 'course_code', 'semester', 'exam_date', 'starts_at')
    if not all(data.get(key) for key in required):
        return jsonify({'error': 'Title, course, semester, date, and start time are required.'}), 400
    exam = Examination(title=data['title'], course_code=data['course_code'], semester=int(data['semester']),
                       exam_date=data['exam_date'], starts_at=data['starts_at'], room=data.get('room'),
                       created_by_user_id=request.current_user.id)
    db.session.add(exam)
    db.session.commit()
    return jsonify({'success': True, 'id': exam.id}), 201


@campus_bp.route('/placement-preparation', methods=['GET', 'POST'])
@require_role([UserRole.STUDENT])
def placement_preparation():
    profile = request.current_user.student_profile
    if not profile:
        return jsonify({'error': 'Student profile not found.'}), 404
    record = PlacementPreparation.query.filter_by(student_profile_id=profile.id).first()
    if request.method == 'GET':
        if not record:
            return jsonify({'success': True, 'data': None})
        scores = [record.aptitude, record.technical, record.communication]
        readiness = round(sum(scores) / len(scores), 2)
        recommendation = 'Maintain consistent practice.' if readiness >= 70 else 'Prioritize foundation and mock interview practice.'
        return jsonify({'success': True, 'data': {
            'aptitude': record.aptitude, 'technical': record.technical,
            'communication': record.communication, 'mock_interviews': record.mock_interviews,
            'target_role': record.target_role, 'readiness_score': readiness,
            'recommendation': recommendation,
            'method': 'Rule-based aggregate of student-entered scores',
        }})
    data = request.get_json() or {}
    fields = ('aptitude', 'technical', 'communication', 'mock_interviews')
    if any(not isinstance(data.get(field), int) or data[field] < 0 or (field != 'mock_interviews' and data[field] > 100) for field in fields):
        return jsonify({'error': 'Scores must be integers; preparation scores range from 0 to 100.'}), 400
    if not record:
        record = PlacementPreparation(student_profile_id=profile.id)
        db.session.add(record)
    for field in fields:
        setattr(record, field, data[field])
    record.target_role = str(data.get('target_role', '')).strip()[:120] or None
    db.session.commit()
    return jsonify({'success': True, 'message': 'Placement preparation record updated.'}), 200
