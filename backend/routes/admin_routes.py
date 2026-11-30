from flask import Blueprint, jsonify, request

from backend.auth import log_audit, require_role
from backend.models import AuditLog, User, UserRole, db

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


def _user_dict(user):
    return {
        'id': user.id,
        'email': user.email,
        'full_name': user.full_name,
        'role': user.role,
        'is_active': user.is_active,
        'created_at': user.created_at.isoformat() if user.created_at else None,
        'last_login': user.last_login.isoformat() if user.last_login else None,
    }


@admin_bp.route('/users', methods=['GET'])
@require_role([UserRole.ADMIN, UserRole.HOD])
def list_users():
    role = (request.args.get('role') or '').strip()
    query = User.query
    if role:
        query = query.filter_by(role=role)
    return jsonify({'success': True, 'data': [_user_dict(user) for user in query.order_by(User.created_at.desc()).limit(500).all()]})


@admin_bp.route('/users/<int:user_id>/status', methods=['PATCH'])
@require_role([UserRole.ADMIN, UserRole.HOD])
def set_user_status(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found.'}), 404
    if user.role == UserRole.ADMIN and request.current_user.role != UserRole.ADMIN:
        return jsonify({'error': 'Only an administrator may change another administrator.'}), 403
    is_active = (request.get_json() or {}).get('is_active')
    if not isinstance(is_active, bool):
        return jsonify({'error': 'is_active must be true or false.'}), 400
    user.is_active = is_active
    user.token_version = (user.token_version or 1) + 1
    db.session.commit()
    log_audit('Update User Status', 'Administration', f'{user.email} is_active={is_active}', user=request.current_user)
    return jsonify({'success': True, 'data': _user_dict(user)})


@admin_bp.route('/staff', methods=['POST'])
@require_role([UserRole.ADMIN, UserRole.HOD])
def provision_staff():
    data = request.get_json() or {}
    email = str(data.get('email', '')).strip().lower()
    full_name = str(data.get('full_name', '')).strip()
    role = str(data.get('role', '')).strip()
    password = str(data.get('password', ''))
    if role not in {UserRole.HOD, UserRole.FACULTY, UserRole.ASSOCIATION}:
        return jsonify({'error': 'Provisionable roles are HOD, Faculty, and AIML Association Coordinator.'}), 400
    if not email or not full_name or len(password) < 10:
        return jsonify({'error': 'Full name, email, and a strong password are required.'}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'An account with this email already exists.'}), 409
    from backend.auth import hash_password
    user = User(email=email, password_hash=hash_password(password), full_name=full_name, role=role, is_active=True)
    db.session.add(user)
    db.session.commit()
    log_audit('Provision Staff', 'Administration', f'Provisioned {email} as {role}', user=request.current_user)
    return jsonify({'success': True, 'data': _user_dict(user)}), 201


@admin_bp.route('/audit-logs', methods=['GET'])
@require_role([UserRole.ADMIN, UserRole.HOD])
def audit_logs():
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(500).all()
    return jsonify({'success': True, 'data': [log.to_dict() for log in logs]})
