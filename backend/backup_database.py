import os
import sqlite3
from datetime import datetime

from sqlalchemy.engine import make_url


def backup_sqlite_database(app, backup_dir=None):
    database_url = make_url(app.config['SQLALCHEMY_DATABASE_URI'])
    if database_url.get_backend_name() != 'sqlite':
        raise RuntimeError('This backup command supports SQLite only; use managed backups or pg_dump for PostgreSQL.')
    if not database_url.database or database_url.database == ':memory:':
        raise RuntimeError('A file-backed SQLite database is required for backups.')

    source_path = os.path.abspath(database_url.database)
    if not os.path.isfile(source_path):
        raise FileNotFoundError(f'SQLite database does not exist: {source_path}')

    destination_dir = backup_dir or app.config['BACKUP_FOLDER']
    os.makedirs(destination_dir, exist_ok=True)
    timestamp = datetime.utcnow().strftime('%Y%m%dT%H%M%S%fZ')
    destination_path = os.path.join(destination_dir, f'aiml-digital-twin-{timestamp}.sqlite3')

    source = sqlite3.connect(source_path)
    try:
        destination = sqlite3.connect(destination_path)
        try:
            source.backup(destination)
        finally:
            destination.close()
    finally:
        source.close()
    return destination_path


if __name__ == '__main__':
    from backend.app import create_app

    application = create_app()
    with application.app_context():
        print(backup_sqlite_database(application))
