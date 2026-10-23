import os
from werkzeug.utils import secure_filename
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from backend.models import db, Document, VerificationStatus, UserRole
from backend.auth import require_role, log_audit

document_bp = Blueprint('document', __name__, url_prefix='/api/documents')

ALLOWED_EXTENSIONS = {'pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@document_bp.route('', methods=['GET'])
def get_documents():
    category = request.args.get('category')
    query = Document.query
    if category:
        query = query.filter_by(category=category)
    docs = query.order_by(Document.created_at.desc()).all()
    return jsonify({'success': True, 'count': len(docs), 'data': [d.to_dict() for d in docs]})

@document_bp.route('/upload', methods=['POST'])
def upload_document():
    user = request.current_user
    if not user:
        return jsonify({'error': 'Unauthorized. Please login.'}), 401
        
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded.'}), 400
        
    file = request.files['file']
    category = request.form.get('category', 'General')
    
    if file.filename == '':
        return jsonify({'error': 'No selected file.'}), 400
        
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        # Prefix with user ID & timestamp
        saved_filename = f"{user.id}_{int(os.path.getmtime(current_app.config['UPLOAD_FOLDER']) if os.path.exists(current_app.config['UPLOAD_FOLDER']) else 1)}_{filename}"
        
        upload_dir = current_app.config['UPLOAD_FOLDER']
        if not os.path.exists(upload_dir):
            os.makedirs(upload_dir, exist_ok=True)
            
        file_path = os.path.join(upload_dir, saved_filename)
        file.save(file_path)
        
        rel_url = f"/api/documents/download/{saved_filename}"
        
        doc = Document(
            file_name=filename,
            file_path=rel_url,
            category=category,
            uploaded_by_user_id=user.id,
            uploaded_by_name=user.full_name,
            uploader_role=user.role,
            verification_status=VerificationStatus.APPROVED if user.role in [UserRole.HOD, UserRole.FACULTY] else VerificationStatus.SUBMITTED
        )
        db.session.add(doc)
        db.session.commit()
        
        log_audit('Document Upload', f"File: {filename}", f"Category: {category}", user=user)
        
        return jsonify({
            'success': True,
            'message': 'File uploaded successfully.',
            'url': rel_url,
            'document': doc.to_dict()
        })
        
    return jsonify({'error': 'Invalid file format. Supported formats: PDF, PNG, JPG, DOC, DOCX'}), 400

@document_bp.route('/download/<filename>', methods=['GET'])
def download_file(filename):
    upload_dir = current_app.config['UPLOAD_FOLDER']
    return send_from_directory(upload_dir, secure_filename(filename))
