import functools
import datetime
import jwt
import bcrypt
from flask import request, jsonify, current_app
from backend.models import db, User, AuditLog

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def check_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False

def generate_token(user: User) -> str:
    payload = {
        'sub': str(user.id),
        'email': user.email,
        'name': user.full_name,
        'role': user.role,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(minutes=30),
        'iat': datetime.datetime.utcnow(),
        'token_version': user.token_version,
        'token_type': 'access'
    }
    return jwt.encode(payload, current_app.config['JWT_SECRET_KEY'], algorithm='HS256')

def generate_refresh_token(user: User) -> str:
    payload = {
        'sub': str(user.id),
        'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7),
        'iat': datetime.datetime.utcnow(),
        'token_version': user.token_version,
        'token_type': 'refresh'
    }
    return jwt.encode(payload, current_app.config['JWT_SECRET_KEY'], algorithm='HS256')

def decode_token(token: str):
    try:
        return jwt.decode(token, current_app.config['JWT_SECRET_KEY'], algorithms=['HS256'])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None

def get_current_user():
    auth_header = request.headers.get('Authorization')
    if not auth_header:
        return None
    try:
        token = auth_header.split(' ')[1] if ' ' in auth_header else auth_header
        payload = decode_token(token)
        if not payload or 'sub' not in payload:
            return None
        if payload.get('token_type', 'access') != 'access':
            return None
        user_id = int(payload['sub'])
        user = User.query.filter_by(id=user_id).first()
        if not user or payload.get('token_version', 1) != user.token_version:
            return None
        return user
    except Exception:
        return None

def require_auth(f):
    @functools.wraps(f)
    def decorated(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({'error': 'Unauthorized access. Valid token required.'}), 401
        if not user.is_active:
            return jsonify({'error': 'Account is deactivated.'}), 403
        request.current_user = user
        return f(*args, **kwargs)
    return decorated

def require_role(roles):
    if isinstance(roles, str):
        roles = [roles]
    def decorator(f):
        @functools.wraps(f)
        def decorated(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({'error': 'Unauthorized access.'}), 401
            if not user.is_active:
                return jsonify({'error': 'Account is deactivated.'}), 403
            if user.role not in roles:
                return jsonify({'error': f'Access forbidden for role {user.role}. Required: {", ".join(roles)}'}), 403
            request.current_user = user
            return f(*args, **kwargs)
        return decorated
    return decorator

def log_audit(action: str, resource: str, details: str = None, user: User = None):
    try:
        if not user:
            user = getattr(request, 'current_user', None) or get_current_user()
        user_id = user.id if user else None
        user_name = user.full_name if user else 'System/Anonymous'
        user_role = user.role if user else 'Guest'
        
        log = AuditLog(
            user_id=user_id,
            user_name=user_name,
            user_role=user_role,
            action=action,
            resource=resource,
            details=details,
            ip_address=request.remote_addr or '127.0.0.1'
        )
        db.session.add(log)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Audit log error: {e}")
