import os
import sys
from sqlalchemy import inspect, text

# Ensure root directory is in sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
from backend.config import Config, validate_production_config
from backend.models import db
from flask_migrate import Migrate

migrate = Migrate()

def create_app(config_override=None):
    app = Flask(
        __name__,
        static_folder=os.path.join(os.path.dirname(os.path.dirname(__file__)), 'static'),
        template_folder=os.path.join(os.path.dirname(os.path.dirname(__file__)), 'templates')
    )
    app.config.from_object(Config)
    if config_override:
        app.config.update(config_override)
    validate_production_config(app.config)
    
    cors_origins = app.config.get('CORS_ORIGINS') or []
    if isinstance(cors_origins, str):
        cors_origins = [origin.strip() for origin in cors_origins.split(',') if origin.strip()]
    if cors_origins:
        CORS(app, origins=cors_origins)
    
    # Init DB
    db.init_app(app)
    migrate.init_app(app, db)
    
    # Register blueprints
    from backend.routes.public_routes import public_bp
    from backend.routes.auth_routes import auth_bp
    from backend.routes.hod_routes import hod_bp
    from backend.routes.verification_routes import verification_bp
    from backend.routes.student_routes import student_bp
    from backend.routes.faculty_routes import faculty_bp
    from backend.routes.alumni_routes import alumni_bp
    from backend.routes.association_routes import association_bp
    from backend.routes.online_class_routes import online_class_bp
    from backend.routes.notification_routes import notification_bp
    from backend.routes.document_routes import document_bp
    from backend.routes.ai_routes import ai_bp
    from backend.routes.pdf_routes import pdf_bp
    from backend.routes.campus_routes import campus_bp
    from backend.routes.admin_routes import admin_bp
    
    app.register_blueprint(public_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(hod_bp)
    app.register_blueprint(verification_bp)
    app.register_blueprint(student_bp)
    app.register_blueprint(faculty_bp)
    app.register_blueprint(alumni_bp)
    app.register_blueprint(association_bp)
    app.register_blueprint(online_class_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(document_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(pdf_bp)
    app.register_blueprint(campus_bp)
    app.register_blueprint(admin_bp)

    @app.after_request
    def add_security_headers(response):
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'DENY')
        response.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        if str(app.config.get('APP_ENV', '')).lower() == 'production':
            response.headers.setdefault(
                'Strict-Transport-Security',
                'max-age=31536000; includeSubDomains',
            )
        return response
    
    # Route for serving main SPA application
    @app.route('/')
    @app.route('/aiml-digital-twin')
    @app.route('/aiml-portal')
    def index():
        return render_template('index.html')
        
    @app.errorhandler(404)
    def page_not_found(e):
        if request.path.startswith('/api/'):
            return jsonify({'error': 'API endpoint not found.'}), 404
        return render_template('index.html')
        
    with app.app_context():
        db.create_all()
        user_columns = {column['name'] for column in inspect(db.engine).get_columns('users')}
        reset_columns = {
            'reset_code_hash': 'VARCHAR(64)',
            'reset_code_attempts': 'INTEGER NOT NULL DEFAULT 0',
            'reset_code_sent_at': 'TIMESTAMP',
            'login_attempts': 'INTEGER NOT NULL DEFAULT 0',
            'locked_until': 'TIMESTAMP',
            'token_version': 'INTEGER NOT NULL DEFAULT 1',
        }
        with db.engine.begin() as connection:
            for column_name, column_type in reset_columns.items():
                if column_name not in user_columns:
                    connection.execute(text(
                        f'ALTER TABLE users ADD COLUMN {column_name} {column_type}'
                    ))
        
    return app

if __name__ == '__main__':
    app = create_app()
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=app.config['DEBUG'])
