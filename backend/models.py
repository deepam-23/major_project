from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
import json

db = SQLAlchemy()

class VerificationStatus:
    DRAFT = 'Draft'
    SUBMITTED = 'Submitted'
    UNDER_REVIEW = 'Under Review'
    APPROVED = 'Approved'
    REJECTED = 'Rejected'
    CORRECTION_REQUIRED = 'Correction Required'

class UserRole:
    ADMIN = 'Admin'
    HOD = 'HOD'
    FACULTY = 'Faculty'
    STUDENT = 'Student'
    ALUMNI = 'Alumni'
    ASSOCIATION = 'AIML Association Coordinator'

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)
    full_name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(50), nullable=False, default=UserRole.STUDENT)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_login = db.Column(db.DateTime, nullable=True)
    reset_code = db.Column(db.String(10), nullable=True)
    reset_code_expires = db.Column(db.DateTime, nullable=True)
    reset_code_hash = db.Column(db.String(64), nullable=True)
    reset_code_attempts = db.Column(db.Integer, nullable=False, default=0)
    reset_code_sent_at = db.Column(db.DateTime, nullable=True)
    login_attempts = db.Column(db.Integer, nullable=False, default=0)
    locked_until = db.Column(db.DateTime, nullable=True)
    token_version = db.Column(db.Integer, nullable=False, default=1)
    
    # Relationships
    student_profile = db.relationship('StudentProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    faculty_profile = db.relationship('FacultyProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    alumni_profile = db.relationship('AlumniProfile', backref='user', uselist=False, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'email': self.email,
            'full_name': self.full_name,
            'role': self.role,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'last_login': self.last_login.isoformat() if self.last_login else None
        }

class StudentProfile(db.Model):
    __tablename__ = 'student_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True)
    usn = db.Column(db.String(20), unique=True, nullable=False, index=True)
    semester = db.Column(db.Integer, nullable=False, default=5)
    section = db.Column(db.String(5), nullable=False, default='A')
    college_email = db.Column(db.String(120), nullable=True)
    phone = db.Column(db.String(20), nullable=True)
    photo_url = db.Column(db.String(255), nullable=True)
    cgpa = db.Column(db.Float, default=0.0)
    current_backlogs = db.Column(db.Integer, default=0)
    history_of_backlogs = db.Column(db.Integer, default=0)
    sgpa_json = db.Column(db.Text, default='{}') # {"sem1": 8.2, "sem2": 8.5...}
    attendance_pct = db.Column(db.Float, default=85.0)
    bio = db.Column(db.Text, nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    completion_pct = db.Column(db.Integer, default=50)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    skills = db.relationship('StudentSkill', backref='student', cascade='all, delete-orphan')
    projects = db.relationship('Project', backref='student', cascade='all, delete-orphan')
    internships = db.relationship('Internship', backref='student', cascade='all, delete-orphan')
    certifications = db.relationship('Certification', backref='student', cascade='all, delete-orphan')
    placements = db.relationship('Placement', backref='student', cascade='all, delete-orphan')

    def calculate_completion(self):
        pct = 20 # Base
        if self.usn and self.college_email: pct += 20
        if self.photo_url: pct += 10
        if self.cgpa > 0: pct += 10
        if len(self.skills) > 0: pct += 10
        if len(self.projects) > 0: pct += 10
        if len(self.internships) > 0: pct += 10
        if len(self.certifications) > 0: pct += 10
        self.completion_pct = min(100, pct)
        return self.completion_pct

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'full_name': self.user.full_name if self.user else '',
            'email': self.user.email if self.user else '',
            'usn': self.usn,
            'semester': self.semester,
            'section': self.section,
            'college_email': self.college_email,
            'phone': self.phone,
            'photo_url': self.photo_url,
            'cgpa': self.cgpa,
            'current_backlogs': self.current_backlogs or 0,
            'history_of_backlogs': self.history_of_backlogs or 0,
            'sgpa_history': json.loads(self.sgpa_json) if self.sgpa_json else {},
            'attendance_pct': self.attendance_pct,
            'bio': self.bio,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'completion_pct': self.completion_pct,
            'skills_count': len(self.skills),
            'projects_count': len(self.projects),
            'internships_count': len(self.internships),
            'certifications_count': len(self.certifications),
            'placements_count': len(self.placements)
        }

class FacultyProfile(db.Model):
    __tablename__ = 'faculty_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True)
    employee_id = db.Column(db.String(30), unique=True, nullable=False)
    designation = db.Column(db.String(100), nullable=False) # Professor, Associate Professor, Assistant Professor, HOD
    department = db.Column(db.String(100), default='Artificial Intelligence & Machine Learning')
    official_email = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(20), nullable=True)
    photo_url = db.Column(db.String(255), nullable=True)
    qualification = db.Column(db.String(150), nullable=True) # Ph.D. in Computer Science & Eng.
    specialization = db.Column(db.String(200), nullable=True) # Deep Learning, Computer Vision, GenAI
    experience_years = db.Column(db.Integer, default=5)
    
    subjects_handled_json = db.Column(db.Text, default='[]') # ["Generative AI", "Machine Learning"]
    academic_responsibilities = db.Column(db.Text, nullable=True)
    mentoring_responsibilities = db.Column(db.Text, nullable=True)
    
    resume_url = db.Column(db.String(255), nullable=True)
    research_interests = db.Column(db.Text, nullable=True)
    publications_json = db.Column(db.Text, default='[]') # List of paper objects
    patents_json = db.Column(db.Text, default='[]')
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.APPROVED)
    rejection_reason = db.Column(db.Text, nullable=True)
    completion_pct = db.Column(db.Integer, default=90)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'full_name': self.user.full_name if self.user else '',
            'email': self.user.email if self.user else '',
            'employee_id': self.employee_id,
            'designation': self.designation,
            'department': self.department,
            'official_email': self.official_email,
            'phone': self.phone,
            'photo_url': self.photo_url,
            'qualification': self.qualification,
            'specialization': self.specialization,
            'experience_years': self.experience_years,
            'subjects_handled': json.loads(self.subjects_handled_json) if self.subjects_handled_json else [],
            'academic_responsibilities': self.academic_responsibilities,
            'mentoring_responsibilities': self.mentoring_responsibilities,
            'resume_url': self.resume_url,
            'research_interests': self.research_interests,
            'publications': json.loads(self.publications_json) if self.publications_json else [],
            'patents': json.loads(self.patents_json) if self.patents_json else [],
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'completion_pct': self.completion_pct
        }

class AlumniProfile(db.Model):
    __tablename__ = 'alumni_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True)
    usn = db.Column(db.String(20), nullable=False)
    batch = db.Column(db.String(20), nullable=False) # e.g., 2020-2024
    graduation_year = db.Column(db.Integer, nullable=False, default=2024)
    
    current_company = db.Column(db.String(120), nullable=True)
    current_job_role = db.Column(db.String(120), nullable=True)
    industry = db.Column(db.String(100), nullable=True)
    current_location = db.Column(db.String(100), nullable=True)
    
    higher_studies = db.Column(db.Boolean, default=False)
    higher_studies_uni = db.Column(db.String(150), nullable=True)
    placement_package = db.Column(db.Float, default=0.0) # LPA
    
    linkedin_url = db.Column(db.String(255), nullable=True)
    github_url = db.Column(db.String(255), nullable=True)
    portfolio_url = db.Column(db.String(255), nullable=True)
    proof_url = db.Column(db.String(255), nullable=True) # Offer letter/certificate proof
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    completion_pct = db.Column(db.Integer, default=75)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'full_name': self.user.full_name if self.user else '',
            'email': self.user.email if self.user else '',
            'usn': self.usn,
            'batch': self.batch,
            'graduation_year': self.graduation_year,
            'current_company': self.current_company,
            'current_job_role': self.current_job_role,
            'industry': self.industry,
            'current_location': self.current_location,
            'higher_studies': self.higher_studies,
            'higher_studies_uni': self.higher_studies_uni,
            'placement_package': self.placement_package,
            'linkedin_url': self.linkedin_url,
            'github_url': self.github_url,
            'portfolio_url': self.portfolio_url,
            'proof_url': self.proof_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'completion_pct': self.completion_pct
        }

class StudentSkill(db.Model):
    __tablename__ = 'student_skills'
    
    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    skill_name = db.Column(db.String(80), nullable=False)
    category = db.Column(db.String(50), default='Technical') # AI/ML, Web, Cloud, Programming, Data
    proficiency_level = db.Column(db.String(30), default='Intermediate') # Beginner, Intermediate, Advanced, Expert
    verification_status = db.Column(db.String(30), default=VerificationStatus.APPROVED)

    def to_dict(self):
        return {
            'id': self.id,
            'student_profile_id': self.student_profile_id,
            'skill_name': self.skill_name,
            'category': self.category,
            'proficiency_level': self.proficiency_level,
            'verification_status': self.verification_status
        }

class Project(db.Model):
    __tablename__ = 'projects'
    
    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False)
    technologies = db.Column(db.String(255), nullable=False) # e.g. Python, TensorFlow, React
    github_url = db.Column(db.String(255), nullable=True)
    live_demo_url = db.Column(db.String(255), nullable=True)
    team_members = db.Column(db.String(255), nullable=True)
    report_url = db.Column(db.String(255), nullable=True)
    image_url = db.Column(db.String(255), nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'student_profile_id': self.student_profile_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else '',
            'usn': self.student.usn if self.student else '',
            'title': self.title,
            'description': self.description,
            'technologies': self.technologies,
            'github_url': self.github_url,
            'live_demo_url': self.live_demo_url,
            'team_members': self.team_members,
            'report_url': self.report_url,
            'image_url': self.image_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Internship(db.Model):
    __tablename__ = 'internships'
    
    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    company_name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(100), nullable=False)
    duration_months = db.Column(db.Integer, default=3)
    stipend = db.Column(db.String(50), nullable=True) # e.g. ₹20,000 / month
    description = db.Column(db.Text, nullable=True)
    certificate_url = db.Column(db.String(255), nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'student_profile_id': self.student_profile_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else '',
            'usn': self.student.usn if self.student else '',
            'company_name': self.company_name,
            'role': self.role,
            'duration_months': self.duration_months,
            'stipend': self.stipend,
            'description': self.description,
            'certificate_url': self.certificate_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Certification(db.Model):
    __tablename__ = 'certifications'
    
    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    issuing_organization = db.Column(db.String(120), nullable=False) # Coursera, NPTEL, AWS, NVIDIA
    issue_date = db.Column(db.String(50), nullable=True)
    credential_id = db.Column(db.String(100), nullable=True)
    certificate_file_url = db.Column(db.String(255), nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'student_profile_id': self.student_profile_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else '',
            'usn': self.student.usn if self.student else '',
            'title': self.title,
            'issuing_organization': self.issuing_organization,
            'issue_date': self.issue_date,
            'credential_id': self.credential_id,
            'certificate_file_url': self.certificate_file_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Achievement(db.Model):
    __tablename__ = 'achievements'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    category = db.Column(db.String(50), default='Hackathon') # Hackathon, Competition, Academic Award, Research, Other
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=True)
    event_name = db.Column(db.String(150), nullable=True)
    date_achieved = db.Column(db.String(50), nullable=True)
    certificate_url = db.Column(db.String(255), nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        user = User.query.get(self.user_id)
        return {
            'id': self.id,
            'user_id': self.user_id,
            'user_name': user.full_name if user else '',
            'user_role': user.role if user else '',
            'category': self.category,
            'title': self.title,
            'description': self.description,
            'event_name': self.event_name,
            'date_achieved': self.date_achieved,
            'certificate_url': self.certificate_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Placement(db.Model):
    __tablename__ = 'placements'
    
    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    batch = db.Column(db.String(20), nullable=False) # e.g. 2022-2026
    company_name = db.Column(db.String(120), nullable=False)
    job_role = db.Column(db.String(100), nullable=False)
    package_lpa = db.Column(db.Float, nullable=False, default=6.0) # LPA
    placement_year = db.Column(db.Integer, nullable=False, default=2026)
    offer_letter_url = db.Column(db.String(255), nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'student_profile_id': self.student_profile_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else '',
            'usn': self.student.usn if self.student else '',
            'batch': self.batch,
            'company_name': self.company_name,
            'job_role': self.job_role,
            'package_lpa': self.package_lpa,
            'placement_year': self.placement_year,
            'offer_letter_url': self.offer_letter_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class PlacementOutcomeStatus(db.Model):
    __tablename__ = 'placement_outcome_statuses'

    id = db.Column(db.Integer, primary_key=True)
    outcome_key = db.Column(db.String(20), unique=True, nullable=False, index=True)
    status = db.Column(db.String(40), nullable=False, default='Reported')
    updated_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class PlacementOutcomeVerification(db.Model):
    __tablename__ = 'placement_outcome_verifications'

    id = db.Column(db.Integer, primary_key=True)
    outcome_key = db.Column(db.String(20), unique=True, nullable=False, index=True)
    status = db.Column(db.String(30), nullable=False, default='Unverified')
    updated_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Event(db.Model):
    __tablename__ = 'events'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(50), nullable=False) # Workshop, Seminar, Hackathon, Guest Lecture, Industrial Visit
    event_date = db.Column(db.String(50), nullable=False)
    time_str = db.Column(db.String(50), default='10:00 AM')
    venue = db.Column(db.String(150), default='AIML Department Seminar Hall')
    
    faculty_coordinator = db.Column(db.String(120), nullable=True)
    student_coordinator = db.Column(db.String(120), nullable=True)
    resource_person = db.Column(db.String(150), nullable=True)
    
    description = db.Column(db.Text, nullable=False)
    objectives = db.Column(db.Text, nullable=True)
    participant_count = db.Column(db.Integer, default=0)
    
    poster_url = db.Column(db.String(255), nullable=True)
    report_url = db.Column(db.String(255), nullable=True)
    certificates_url = db.Column(db.String(255), nullable=True)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    rejection_reason = db.Column(db.Text, nullable=True)
    created_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'category': self.category,
            'event_date': self.event_date,
            'time_str': self.time_str,
            'venue': self.venue,
            'faculty_coordinator': self.faculty_coordinator,
            'student_coordinator': self.student_coordinator,
            'resource_person': self.resource_person,
            'description': self.description,
            'objectives': self.objectives,
            'participant_count': self.participant_count,
            'poster_url': self.poster_url,
            'report_url': self.report_url,
            'certificates_url': self.certificates_url,
            'verification_status': self.verification_status,
            'rejection_reason': self.rejection_reason,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class EventParticipant(db.Model):
    __tablename__ = 'event_participants'
    
    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('events.id'), nullable=False)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    student_name = db.Column(db.String(120), nullable=False)
    usn = db.Column(db.String(20), nullable=False)
    attendance_status = db.Column(db.String(30), default='Attended')
    feedback = db.Column(db.Text, nullable=True)

    def to_dict(self):
        return {
            'id': self.id,
            'event_id': self.event_id,
            'student_profile_id': self.student_profile_id,
            'student_name': self.student_name,
            'usn': self.usn,
            'attendance_status': self.attendance_status,
            'feedback': self.feedback
        }

class OnlineClass(db.Model):
    __tablename__ = 'online_classes'
    
    id = db.Column(db.Integer, primary_key=True)
    faculty_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    faculty_name = db.Column(db.String(120), nullable=False)
    subject = db.Column(db.String(120), nullable=False)
    semester = db.Column(db.Integer, nullable=False) # 3, 5, 7, 8
    section = db.Column(db.String(5), nullable=False, default='A')
    
    class_date = db.Column(db.String(50), nullable=False)
    class_time = db.Column(db.String(50), nullable=False)
    duration_mins = db.Column(db.Integer, default=60)
    
    meeting_url = db.Column(db.String(255), nullable=False)
    jitsi_room_id = db.Column(db.String(100), nullable=False)
    
    total_invited = db.Column(db.Integer, default=42)
    total_joined = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'faculty_user_id': self.faculty_user_id,
            'faculty_name': self.faculty_name,
            'subject': self.subject,
            'semester': self.semester,
            'section': self.section,
            'class_date': self.class_date,
            'class_time': self.class_time,
            'duration_mins': self.duration_mins,
            'meeting_url': self.meeting_url,
            'jitsi_room_id': self.jitsi_room_id,
            'total_invited': self.total_invited,
            'total_joined': self.total_joined,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class OnlineClassParticipant(db.Model):
    __tablename__ = 'online_class_participants'
    
    id = db.Column(db.Integer, primary_key=True)
    online_class_id = db.Column(db.Integer, db.ForeignKey('online_classes.id'), nullable=False)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    joined_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'online_class_id': self.online_class_id,
            'student_profile_id': self.student_profile_id,
            'joined_at': self.joined_at.isoformat() if self.joined_at else None
        }

class Notification(db.Model):
    __tablename__ = 'notifications'
    
    id = db.Column(db.Integer, primary_key=True)
    sender_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    sender_name = db.Column(db.String(120), nullable=False)
    sender_role = db.Column(db.String(50), nullable=False)
    
    target_audience = db.Column(db.String(50), nullable=False) # All Students, All Faculty, All Alumni, Specific Semester, Selected Batch
    semester_filter = db.Column(db.Integer, nullable=True)
    section_filter = db.Column(db.String(5), nullable=True)
    
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    attachment_url = db.Column(db.String(255), nullable=True)
    category = db.Column(db.String(50), default='General Notice') # General Notice, Urgent Notice, Exam Schedule, Placement Alert
    
    is_scheduled = db.Column(db.Boolean, default=False)
    scheduled_for = db.Column(db.String(50), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    recipients = db.relationship('NotificationRecipient', backref='notification', cascade='all, delete-orphan')

    def to_dict(self):
        total_recipients = len(self.recipients)
        read_count = sum(1 for r in self.recipients if r.is_read)
        return {
            'id': self.id,
            'sender_name': self.sender_name,
            'sender_role': self.sender_role,
            'target_audience': self.target_audience,
            'semester_filter': self.semester_filter,
            'section_filter': self.section_filter,
            'title': self.title,
            'message': self.message,
            'attachment_url': self.attachment_url,
            'category': self.category,
            'is_scheduled': self.is_scheduled,
            'scheduled_for': self.scheduled_for,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'total_recipients': total_recipients,
            'read_count': read_count,
            'unread_count': total_recipients - read_count
        }

class NotificationRecipient(db.Model):
    __tablename__ = 'notification_recipients'
    
    id = db.Column(db.Integer, primary_key=True)
    notification_id = db.Column(db.Integer, db.ForeignKey('notifications.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    is_read = db.Column(db.Boolean, default=False)
    read_at = db.Column(db.DateTime, nullable=True)

class Document(db.Model):
    __tablename__ = 'documents'
    
    id = db.Column(db.Integer, primary_key=True)
    file_name = db.Column(db.String(150), nullable=False)
    file_path = db.Column(db.String(255), nullable=False)
    category = db.Column(db.String(50), nullable=False) # Academic, Placement, Certification, Internship, Project, Association, Notice
    
    uploaded_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    uploaded_by_name = db.Column(db.String(120), nullable=False)
    uploader_role = db.Column(db.String(50), nullable=False)
    
    verification_status = db.Column(db.String(30), default=VerificationStatus.SUBMITTED)
    verified_by_name = db.Column(db.String(120), nullable=True)
    version = db.Column(db.String(20), default='1.0')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'file_name': self.file_name,
            'file_path': self.file_path,
            'category': self.category,
            'uploaded_by_name': self.uploaded_by_name,
            'uploader_role': self.uploader_role,
            'verification_status': self.verification_status,
            'verified_by_name': self.verified_by_name,
            'version': self.version,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class AIReport(db.Model):
    __tablename__ = 'ai_reports'
    
    id = db.Column(db.Integer, primary_key=True)
    report_type = db.Column(db.String(30), nullable=False) # STUDENT or DEPARTMENT
    target_id = db.Column(db.Integer, nullable=True)
    target_name = db.Column(db.String(120), nullable=False)
    report_content_json = db.Column(db.Text, nullable=False)
    generated_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'report_type': self.report_type,
            'target_id': self.target_id,
            'target_name': self.target_name,
            'report_content': json.loads(self.report_content_json) if self.report_content_json else {},
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class AuditLog(db.Model):
    __tablename__ = 'audit_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, nullable=True)
    user_name = db.Column(db.String(120), nullable=False)
    user_role = db.Column(db.String(50), nullable=False)
    action = db.Column(db.String(50), nullable=False) # Login, Approved, Rejected, Upload, Class Created, Notice Sent
    resource = db.Column(db.String(150), nullable=False)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(50), default='127.0.0.1')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_name': self.user_name,
            'user_role': self.user_role,
            'action': self.action,
            'resource': self.resource,
            'details': self.details,
            'ip_address': self.ip_address,
            'created_at': self.created_at.strftime('%d/%m/%Y %I:%M %p') if self.created_at else None
        }

class ProjectShowcase(db.Model):
    __tablename__ = 'project_showcases'

    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('projects.id'), nullable=False, unique=True)
    show_author = db.Column(db.Boolean, nullable=False, default=False)
    status = db.Column(db.String(30), nullable=False, default=VerificationStatus.SUBMITTED)
    reviewed_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    project = db.relationship('Project')

class Opportunity(db.Model):
    __tablename__ = 'opportunities'

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    organization = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(40), nullable=False)
    description = db.Column(db.Text, nullable=False)
    eligibility = db.Column(db.String(500), nullable=True)
    deadline = db.Column(db.Date, nullable=True)
    application_url = db.Column(db.String(500), nullable=True)
    status = db.Column(db.String(30), nullable=False, default=VerificationStatus.SUBMITTED)
    created_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

class OpportunityApplication(db.Model):
    __tablename__ = 'opportunity_applications'
    __table_args__ = (
        db.UniqueConstraint('opportunity_id', 'user_id', name='uq_opportunity_application_user'),
    )

    id = db.Column(db.Integer, primary_key=True)
    opportunity_id = db.Column(db.Integer, db.ForeignKey('opportunities.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    status = db.Column(db.String(30), nullable=False, default='Applied')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    opportunity = db.relationship('Opportunity')

class EventRegistration(db.Model):
    __tablename__ = 'event_registrations'
    __table_args__ = (
        db.UniqueConstraint('event_id', 'student_profile_id', name='uq_event_registration_student'),
    )

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('events.id'), nullable=False)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    registered_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    event = db.relationship('Event')

class AlumniMentorProfile(db.Model):
    __tablename__ = 'alumni_mentor_profiles'

    id = db.Column(db.Integer, primary_key=True)
    alumni_profile_id = db.Column(db.Integer, db.ForeignKey('alumni_profiles.id'), nullable=False, unique=True)
    bio = db.Column(db.String(1000), nullable=False)
    expertise = db.Column(db.String(500), nullable=False)
    capacity = db.Column(db.Integer, nullable=False, default=3)
    opted_in = db.Column(db.Boolean, nullable=False, default=True)
    is_accepting_requests = db.Column(db.Boolean, nullable=False, default=True)
    status = db.Column(db.String(30), nullable=False, default=VerificationStatus.SUBMITTED)
    reviewed_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    alumni_profile = db.relationship('AlumniProfile')

class MentorshipRequest(db.Model):
    __tablename__ = 'mentorship_requests'

    id = db.Column(db.Integer, primary_key=True)
    mentor_profile_id = db.Column(db.Integer, db.ForeignKey('alumni_mentor_profiles.id'), nullable=False)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    topic = db.Column(db.String(150), nullable=False)
    message = db.Column(db.String(1000), nullable=False)
    status = db.Column(db.String(30), nullable=False, default='Pending')
    response = db.Column(db.String(1000), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    mentor_profile = db.relationship('AlumniMentorProfile')
    student_profile = db.relationship('StudentProfile')

class Course(db.Model):
    __tablename__ = 'courses'

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(30), nullable=False, unique=True)
    title = db.Column(db.String(150), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    created_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

class CourseOutcome(db.Model):
    __tablename__ = 'course_outcomes'
    __table_args__ = (
        db.UniqueConstraint('course_id', 'code', name='uq_course_outcome_code'),
    )

    id = db.Column(db.Integer, primary_key=True)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=False)
    code = db.Column(db.String(20), nullable=False)
    description = db.Column(db.String(1000), nullable=False)
    course = db.relationship('Course')

class CourseOutcomeMapping(db.Model):
    __tablename__ = 'course_outcome_mappings'
    __table_args__ = (
        db.UniqueConstraint('course_outcome_id', 'po_code', name='uq_course_outcome_po'),
    )

    id = db.Column(db.Integer, primary_key=True)
    course_outcome_id = db.Column(db.Integer, db.ForeignKey('course_outcomes.id'), nullable=False)
    po_code = db.Column(db.String(10), nullable=False)

class CourseOutcomeAttainment(db.Model):
    __tablename__ = 'course_outcome_attainments'
    __table_args__ = (
        db.UniqueConstraint('course_outcome_id', 'academic_term', name='uq_course_outcome_term'),
    )

    id = db.Column(db.Integer, primary_key=True)
    course_outcome_id = db.Column(db.Integer, db.ForeignKey('course_outcomes.id'), nullable=False)
    academic_term = db.Column(db.String(30), nullable=False)
    attainment_percent = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(30), nullable=False, default=VerificationStatus.SUBMITTED)
    submitted_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    reviewed_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    outcome = db.relationship('CourseOutcome')
    submitted_by = db.relationship('User', foreign_keys=[submitted_by_user_id])

class LabResource(db.Model):
    __tablename__ = 'lab_resources'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    location = db.Column(db.String(150), nullable=False)
    description = db.Column(db.String(500), nullable=True)
    capacity = db.Column(db.Integer, nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

class LabBooking(db.Model):
    __tablename__ = 'lab_bookings'

    id = db.Column(db.Integer, primary_key=True)
    resource_id = db.Column(db.Integer, db.ForeignKey('lab_resources.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    purpose = db.Column(db.String(500), nullable=False)
    starts_at = db.Column(db.DateTime, nullable=False)
    ends_at = db.Column(db.DateTime, nullable=False)
    status = db.Column(db.String(30), nullable=False, default='Pending')
    reviewed_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    resource = db.relationship('LabResource')
    user = db.relationship('User', foreign_keys=[user_id])

class SupportTicket(db.Model):
    __tablename__ = 'support_tickets'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    category = db.Column(db.String(40), nullable=False)
    subject = db.Column(db.String(150), nullable=False)
    description = db.Column(db.String(2000), nullable=False)
    status = db.Column(db.String(30), nullable=False, default='Open')
    resolution = db.Column(db.String(1000), nullable=True)
    assigned_to_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    user = db.relationship('User', foreign_keys=[user_id])

class SubjectAttendance(db.Model):
    __tablename__ = 'subject_attendance'

    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    course_code = db.Column(db.String(30), nullable=False)
    subject_name = db.Column(db.String(150), nullable=False)
    academic_term = db.Column(db.String(30), nullable=False)
    conducted_classes = db.Column(db.Integer, nullable=False)
    attended_classes = db.Column(db.Integer, nullable=False)
    recorded_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

class TimetableEntry(db.Model):
    __tablename__ = 'timetable_entries'

    id = db.Column(db.Integer, primary_key=True)
    semester = db.Column(db.Integer, nullable=False)
    section = db.Column(db.String(5), nullable=False)
    day = db.Column(db.String(10), nullable=False)
    starts_at = db.Column(db.String(5), nullable=False)
    ends_at = db.Column(db.String(5), nullable=False)
    course_code = db.Column(db.String(30), nullable=False)
    course_title = db.Column(db.String(150), nullable=False)
    room = db.Column(db.String(50), nullable=False)
    faculty_name = db.Column(db.String(120), nullable=True)
    created_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

class Examination(db.Model):
    __tablename__ = 'examinations'

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    course_code = db.Column(db.String(30), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    exam_date = db.Column(db.String(10), nullable=False)
    starts_at = db.Column(db.String(5), nullable=False)
    room = db.Column(db.String(50), nullable=True)
    created_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

class PlacementPreparation(db.Model):
    __tablename__ = 'placement_preparation'

    id = db.Column(db.Integer, primary_key=True)
    student_profile_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    aptitude = db.Column(db.Integer, nullable=False, default=0)
    technical = db.Column(db.Integer, nullable=False, default=0)
    communication = db.Column(db.Integer, nullable=False, default=0)
    mock_interviews = db.Column(db.Integer, nullable=False, default=0)
    target_role = db.Column(db.String(120), nullable=True)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
