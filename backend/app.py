import os
import sys

# Ensure root directory is in sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask, send_from_directory, render_template, jsonify
from flask_cors import CORS
from backend.config import Config
from backend.models import db

def create_app():
    app = Flask(
        __name__,
        static_folder=os.path.join(os.path.dirname(os.path.dirname(__file__)), 'static'),
        template_folder=os.path.join(os.path.dirname(os.path.dirname(__file__)), 'templates')
    )
    app.config.from_object(Config)
    
    # Enable CORS
    CORS(app)
    
    # Init DB
    db.init_app(app)
    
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
    
    # Route for serving main SPA application
    @app.route('/')
    @app.route('/aiml-digital-twin')
    @app.route('/aiml-portal')
    def index():
        return render_template('index.html')
        
    @app.errorhandler(404)
    def page_not_found(e):
        return render_template('index.html')
        
    with app.app_context():
        db.create_all()
        
    return app

if __name__ == '__main__':
    app = create_app()
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
