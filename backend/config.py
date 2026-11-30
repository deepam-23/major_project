import os
from dotenv import load_dotenv

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(PROJECT_ROOT, '.env'))


APP_ENV = os.environ.get('APP_ENV', 'development').strip().lower()
_secret_key = os.environ.get('SECRET_KEY')
_jwt_secret_key = os.environ.get('JWT_SECRET_KEY')
DEVELOPMENT_SECRET_KEY = 'development-only-secret-key-not-for-production'
DEVELOPMENT_JWT_SECRET_KEY = 'development-only-jwt-key-not-for-production'
_cors_origins = [
    origin.strip()
    for origin in os.environ.get('CORS_ORIGINS', '').split(',')
    if origin.strip()
]


def validate_production_config(config):
    if str(config.get('APP_ENV', '')).lower() != 'production':
        return
    if not config.get('DATABASE_URL'):
        raise RuntimeError('DATABASE_URL must be configured when APP_ENV=production.')
    secret_key = config.get('SECRET_KEY')
    jwt_secret_key = config.get('JWT_SECRET_KEY')
    if not secret_key or len(secret_key) < 32 or secret_key == DEVELOPMENT_SECRET_KEY:
        raise RuntimeError('Set SECRET_KEY to a random value of at least 32 characters in production.')
    if not jwt_secret_key or len(jwt_secret_key) < 32 or jwt_secret_key == DEVELOPMENT_JWT_SECRET_KEY:
        raise RuntimeError('Set JWT_SECRET_KEY to a random value of at least 32 characters in production.')
    if secret_key == jwt_secret_key:
        raise RuntimeError('SECRET_KEY and JWT_SECRET_KEY must be different values in production.')
    cors_origins = config.get('CORS_ORIGINS') or []
    if isinstance(cors_origins, str):
        cors_origins = [origin.strip() for origin in cors_origins.split(',') if origin.strip()]
    if '*' in cors_origins:
        raise RuntimeError('CORS_ORIGINS must list exact trusted origins in production; wildcard access is not allowed.')
    if config.get('DEBUG'):
        raise RuntimeError('Debug mode must be disabled when APP_ENV=production.')


class Config:
    APP_ENV = APP_ENV
    DEBUG = os.environ.get('APP_DEBUG', 'false').strip().lower() in {'true', '1', 'on'}
    SECRET_KEY = _secret_key or DEVELOPMENT_SECRET_KEY
    JWT_SECRET_KEY = _jwt_secret_key or DEVELOPMENT_JWT_SECRET_KEY
    CORS_ORIGINS = _cors_origins
    
    # Database
    BASE_DIR = os.path.abspath(os.path.dirname(__file__))
    BACKUP_FOLDER = os.environ.get('BACKUP_FOLDER', os.path.join(BASE_DIR, 'backups'))
    DATABASE_URL = os.environ.get('DATABASE_URL')
    SQLALCHEMY_DATABASE_URI = DATABASE_URL or f"sqlite:///{os.path.join(BASE_DIR, 'aiml_digital_twin.db')}"
    if SQLALCHEMY_DATABASE_URI.startswith('postgres://'):
        SQLALCHEMY_DATABASE_URI = SQLALCHEMY_DATABASE_URI.replace('postgres://', 'postgresql://', 1)
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Uploads
    UPLOAD_FOLDER = os.path.join(os.path.dirname(BASE_DIR), 'uploads')
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16 MB max upload
    
    # Gemini AI
    GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')
    
    # SMTP Email Abstraction
    MAIL_SERVER = os.environ.get('MAIL_SERVER', 'smtp.gmail.com')
    MAIL_PORT = int(os.environ.get('MAIL_PORT', 587))
    MAIL_USE_TLS = os.environ.get('MAIL_USE_TLS', 'true').lower() in ['true', 'on', '1']
    MAIL_USERNAME = os.environ.get('MAIL_USERNAME', '')
    MAIL_PASSWORD = os.environ.get('MAIL_PASSWORD', '')
    MAIL_DEFAULT_SENDER = os.environ.get('MAIL_DEFAULT_SENDER', 'aiml-dept@becbgk.edu')
