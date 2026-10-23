import re
import random
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from backend.models import db, User, UserRole, StudentProfile, FacultyProfile, AlumniProfile, VerificationStatus
from backend.auth import hash_password, check_password, generate_token, require_auth, get_current_user, log_audit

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
        
    if not check_password(password, user.password_hash):
        return jsonify({'error': 'Incorrect password. Please verify your password and try again.'}), 401
        
    if not user.is_active:
        return jsonify({'error': 'Account is deactivated. Please contact HOD.'}), 403
        
    user.last_login = datetime.utcnow()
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
        'user': user_dict
    })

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
        
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters long.'}), 400
        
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
        
    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'No registered account was found with this email address.'}), 404
        
    # Generate 6-digit OTP verification code
    otp = f"{random.randint(100000, 999999)}"
    user.reset_code = otp
    user.reset_code_expires = datetime.utcnow() + timedelta(minutes=15)
    db.session.commit()
    
    log_audit('Password Reset Request', 'User Auth', f'Generated verification OTP for {user.email}', user=user)
    
    return jsonify({
        'success': True,
        'message': f'Verification OTP sent to {email}.',
        'otp': otp # Returned for demonstration/testing in notification toast
    })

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
        return jsonify({'error': 'Invalid email address.'}), 404
        
    if not user.reset_code or user.reset_code != otp:
        return jsonify({'error': 'Invalid verification code. Please check the code and try again.'}), 400
        
    if user.reset_code_expires and datetime.utcnow() > user.reset_code_expires:
        return jsonify({'error': 'Verification code has expired. Please request a new code.'}), 400
        
    user.password_hash = hash_password(new_password)
    user.reset_code = None
    user.reset_code_expires = None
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

