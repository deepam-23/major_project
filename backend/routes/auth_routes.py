import hashlib
import hmac
import re
import secrets
import smtplib
import ssl
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify, current_app
from backend.models import db, User, UserRole, StudentProfile, FacultyProfile, AlumniProfile, VerificationStatus
from backend.auth import hash_password, check_password, generate_token, generate_refresh_token, require_auth, get_current_user, log_audit
from backend.mail import send_password_reset_email

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

EMAIL_REGEX = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400
        
    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': "Account not found! If you don't have an account, please sign up first."}), 404
        
    now = datetime.utcnow()
    production_lockout = str(current_app.config.get('APP_ENV', '')).lower() == 'production'
    if production_lockout and user.locked_until and user.locked_until > now:
        seconds = int((user.locked_until - now).total_seconds())
        return jsonify({'error': f'Too many failed attempts. Try again in {seconds} seconds.'}), 429

    if not check_password(password, user.password_hash):
        if production_lockout:
            user.login_attempts = (user.login_attempts or 0) + 1
            if user.login_attempts >= 5:
                user.locked_until = now + timedelta(minutes=15)
            db.session.commit()
        return jsonify({'error': 'Incorrect password. Please verify your password and try again.'}), 401
        
    if not user.is_active:
        return jsonify({'error': 'Account is deactivated. Please contact HOD.'}), 403
        
    user.last_login = datetime.utcnow()
    user.login_attempts = 0
    user.locked_until = None
    db.session.commit()
    
    token = generate_token(user)
    log_audit('Login', 'User Auth', f'User {user.full_name} ({user.role}) logged in successfully.', user=user)
    
    user_dict = user.to_dict()
    if user.role == UserRole.STUDENT and user.student_profile:
        user_dict['profile'] = user.student_profile.to_dict()
    elif (user.role in [UserRole.FACULTY, UserRole.HOD]) and user.faculty_profile:
        user_dict['profile'] = user.faculty_profile.to_dict()
    elif user.role == UserRole.ALUMNI and user.alumni_profile:
        user_dict['profile'] = user.alumni_profile.to_dict()
        
    return jsonify({
        'success': True,
        'message': f'Login successful! Welcome back, {user.full_name}.',
        'token': token,
        'refresh_token': generate_refresh_token(user),
        'user': user_dict
    })

@auth_bp.route('/refresh', methods=['POST'])
def refresh():
    data = request.get_json() or {}
    refresh_token = data.get('refresh_token', '')
    payload = __import__('backend.auth', fromlist=['decode_token']).decode_token(refresh_token)
    if not payload or payload.get('token_type') != 'refresh':
        return jsonify({'error': 'Invalid or expired refresh token.'}), 401
    try:
        user = db.session.get(User, int(payload['sub']))
    except (TypeError, ValueError):
        user = None
    if not user or not user.is_active or payload.get('token_version', 1) != user.token_version:
        return jsonify({'error': 'Invalid or expired refresh token.'}), 401
    return jsonify({'success': True, 'token': generate_token(user), 'refresh_token': generate_refresh_token(user)})

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    full_name = data.get('full_name', '').strip()
    role = data.get('role', UserRole.STUDENT)
    
    if not email or not password or not full_name:
        return jsonify({'error': 'Full name, email address, and password are required.'}), 400
        
    if not re.match(EMAIL_REGEX, email):
        return jsonify({'error': 'Please enter a valid email address format (e.g. name@example.com or usn@becbgk.edu).'}), 400

    if role not in [UserRole.STUDENT, UserRole.ALUMNI]:
        if role in [UserRole.FACULTY, UserRole.HOD, UserRole.ASSOCIATION]:
            return jsonify({
                'error': 'Faculty, HOD, and coordinator accounts must be provisioned by an administrator.'
            }), 403
        return jsonify({'error': 'Please choose a supported account role.'}), 400
        
    if len(password) < 10 or not re.search(r'[A-Z]', password) or not re.search(r'[a-z]', password) or not re.search(r'[0-9]', password):
        return jsonify({'error': 'Password must contain at least 10 characters, uppercase, lowercase, and a number.'}), 400
        
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'An account with this email address already exists. Please log in or use Forgot Password.'}), 409
        
    hashed_pwd = hash_password(password)
    user = User(
        email=email,
        password_hash=hashed_pwd,
        full_name=full_name,
        role=role,
        is_active=True
    )
    db.session.add(user)
    db.session.flush() # get user.id
    
    # Initialize profile with APPROVED status & 100% completion so no review is required
    if role == UserRole.STUDENT:
        usn = data.get('usn', '').strip().upper()
        if not usn or StudentProfile.query.filter_by(usn=usn).first():
            usn = f"2BA24AI{user.id:03d}"
        if StudentProfile.query.filter_by(usn=usn).first():
            usn = f"{usn}-{user.id}"
            
        profile = StudentProfile(
            user_id=user.id,
            usn=usn,
            semester=int(data.get('semester', 7)),
            section=data.get('section', 'A'),
            college_email=email,
            phone=data.get('phone', '+91 98765 43210'),
            photo_url='https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
            cgpa=float(data.get('cgpa', 8.2)),
            bio=data.get('bio', 'AIML Student at Basaveshwar Engineering College, Bagalkote.'),
            verification_status=VerificationStatus.APPROVED,
            completion_pct=100
        )
        db.session.add(profile)
    elif role in [UserRole.FACULTY, UserRole.HOD]:
        emp_id = data.get('employee_id', '').strip()
        if not emp_id or FacultyProfile.query.filter_by(employee_id=emp_id).first():
            emp_id = f"BEC-AIML-F{user.id:03d}"
        profile = FacultyProfile(
            user_id=user.id,
            employee_id=emp_id,
            designation='HOD' if role == UserRole.HOD else data.get('designation', 'Assistant Professor'),
            department='Artificial Intelligence & Machine Learning',
            official_email=email,
            phone=data.get('phone', '+91 94480 12345'),
            qualification=data.get('qualification', 'M.Tech / Ph.D.'),
            specialization=data.get('specialization', 'Artificial Intelligence & Machine Learning'),
            experience_years=int(data.get('experience_years', 5)),
            verification_status=VerificationStatus.APPROVED,
            completion_pct=100
        )
        db.session.add(profile)
    elif role == UserRole.ALUMNI:
        usn = data.get('usn', f"2BA19AI{user.id:03d}").upper()
        profile = AlumniProfile(
            user_id=user.id,
            usn=usn,
            batch=data.get('batch', '2020-2024'),
            graduation_year=int(data.get('graduation_year', 2024)),
            current_company=data.get('current_company', 'Tech Solutions'),
            current_job_role=data.get('current_job_role', 'Software Engineer'),
            verification_status=VerificationStatus.APPROVED,
            completion_pct=100
        )
        db.session.add(profile)
        
    db.session.commit()
    token = generate_token(user)
    log_audit('Register', 'User Account', f'Created account for {full_name} as {role} (Auto-Approved 100%)', user=user)
    
    user_dict = user.to_dict()
    if user.role == UserRole.STUDENT and user.student_profile:
        user_dict['profile'] = user.student_profile.to_dict()
    elif (user.role in [UserRole.FACULTY, UserRole.HOD]) and user.faculty_profile:
        user_dict['profile'] = user.faculty_profile.to_dict()
    elif user.role == UserRole.ALUMNI and user.alumni_profile:
        user_dict['profile'] = user.alumni_profile.to_dict()
    
    return jsonify({
        'success': True,
        'message': f'Account registered successfully as {role}! Profile 100% complete and verified.',
        'token': token,
        'user': user_dict
    }), 201

@auth_bp.route('/me', methods=['GET'])
@require_auth
def get_me():
    user = request.current_user
    data = user.to_dict()
    
    if user.role == UserRole.STUDENT and user.student_profile:
        data['profile'] = user.student_profile.to_dict()
    elif (user.role in [UserRole.FACULTY, UserRole.HOD]) and user.faculty_profile:
        data['profile'] = user.faculty_profile.to_dict()
    elif user.role == UserRole.ALUMNI and user.alumni_profile:
        data['profile'] = user.alumni_profile.to_dict()
        
    return jsonify({'success': True, 'data': data})

@auth_bp.route('/forgot-password/request', methods=['POST'])
def forgot_password_request():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    
    if not email:
        return jsonify({'error': 'Please enter your registered email address.'}), 400

    if not current_app.config.get('MAIL_USERNAME') or not current_app.config.get('MAIL_PASSWORD'):
        return jsonify({
            'error': 'Email recovery is not configured. Set MAIL_USERNAME and MAIL_PASSWORD in the local .env file, then restart the app.'
        }), 503

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({
            'success': True,
            'message': 'If an account exists for that email, a verification code has been sent.'
        }), 202

    now = datetime.utcnow()
    if user.reset_code_sent_at and now - user.reset_code_sent_at < timedelta(seconds=60):
        return jsonify({
            'success': True,
            'message': 'If an account exists for that email, a verification code has been sent.'
        }), 202

    otp = f"{secrets.randbelow(1_000_000):06d}"
    user.reset_code = None
    user.reset_code_hash = None
    user.reset_code_expires = None
    user.reset_code_attempts = 0
    user.reset_code_sent_at = now
    db.session.commit()

    try:
        send_password_reset_email(user.email, otp)
    except (smtplib.SMTPException, OSError, ssl.SSLError):
        current_app.logger.exception('Could not send password recovery email.')
        return jsonify({
            'error': 'Unable to send a recovery email right now. Please try again later.'
        }), 503

    secret = str(current_app.config['SECRET_KEY']).encode('utf-8')
    user.reset_code_hash = hmac.new(secret, otp.encode('utf-8'), hashlib.sha256).hexdigest()
    user.reset_code_expires = now + timedelta(minutes=15)
    db.session.commit()
    log_audit('Password Reset Request', 'User Auth', f'Sent password recovery email to {user.email}', user=user)

    return jsonify({
        'success': True,
        'message': 'If an account exists for that email, a verification code has been sent.'
    }), 202

@auth_bp.route('/forgot-password/reset', methods=['POST'])
def forgot_password_reset():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    otp = data.get('otp', '').strip()
    new_password = data.get('new_password', '')
    
    if not email or not otp or not new_password:
        return jsonify({'error': 'Email, verification OTP code, and new password are required.'}), 400
        
    if len(new_password) < 6:
        return jsonify({'error': 'New password must be at least 6 characters long.'}), 400
        
    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'Invalid or expired verification code.'}), 400

    if not user.reset_code_hash or not user.reset_code_expires:
        return jsonify({'error': 'Invalid or expired verification code.'}), 400

    if datetime.utcnow() >= user.reset_code_expires:
        user.reset_code_hash = None
        user.reset_code = None
        user.reset_code_expires = None
        db.session.commit()
        return jsonify({'error': 'Verification code has expired. Please request a new code.'}), 400

    secret = str(current_app.config['SECRET_KEY']).encode('utf-8')
    submitted_hash = hmac.new(secret, otp.encode('utf-8'), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(user.reset_code_hash, submitted_hash):
        user.reset_code_attempts = (user.reset_code_attempts or 0) + 1
        if user.reset_code_attempts >= 5:
            user.reset_code_hash = None
            user.reset_code = None
            user.reset_code_expires = None
            db.session.commit()
            return jsonify({'error': 'Too many incorrect codes. Request a new verification code.'}), 429
        db.session.commit()
        return jsonify({'error': 'Invalid verification code. Please check the code and try again.'}), 400

    user.password_hash = hash_password(new_password)
    user.reset_code = None
    user.reset_code_hash = None
    user.reset_code_expires = None
    user.reset_code_attempts = 0
    db.session.commit()
    
    log_audit('Password Reset Success', 'User Auth', f'Password reset via OTP for {user.email}', user=user)
    
    return jsonify({
        'success': True,
        'message': 'Password changed successfully! You can now log in with your new password.'
    })

@auth_bp.route('/complete-profile-100', methods=['POST'])
@require_auth
def complete_profile_100():
    user = request.current_user
    
    if user.role == UserRole.STUDENT and user.student_profile:
        p = user.student_profile
        p.verification_status = VerificationStatus.APPROVED
        p.completion_pct = 100
        if not p.phone: p.phone = '+91 98765 43210'
        if not p.bio: p.bio = 'AIML Student at Basaveshwar Engineering College, Bagalkote.'
        if not p.photo_url: p.photo_url = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
    elif (user.role in [UserRole.FACULTY, UserRole.HOD]) and user.faculty_profile:
        p = user.faculty_profile
        p.verification_status = VerificationStatus.APPROVED
        p.completion_pct = 100
        if not p.phone: p.phone = '+91 94480 12345'
    elif user.role == UserRole.ALUMNI and user.alumni_profile:
        p = user.alumni_profile
        p.verification_status = VerificationStatus.APPROVED
        p.completion_pct = 100
        
    db.session.commit()
    
    user_dict = user.to_dict()
    if user.role == UserRole.STUDENT and user.student_profile:
        user_dict['profile'] = user.student_profile.to_dict()
    elif (user.role in [UserRole.FACULTY, UserRole.HOD]) and user.faculty_profile:
        user_dict['profile'] = user.faculty_profile.to_dict()
    elif user.role == UserRole.ALUMNI and user.alumni_profile:
        user_dict['profile'] = user.alumni_profile.to_dict()
        
    return jsonify({
        'success': True,
        'message': 'Profile details 100% completed and verified successfully!',
        'user': user_dict
    })

