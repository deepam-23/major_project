import smtplib
import ssl
from email.message import EmailMessage

from flask import current_app


def send_password_reset_email(recipient, code):
    message = EmailMessage()
    message['Subject'] = 'AIML Digital Twin password reset'
    message['From'] = current_app.config['MAIL_DEFAULT_SENDER']
    message['To'] = recipient
    message.set_content(
        'Use this verification code to reset your AIML Digital Twin password: '
        f'{code}\n\nThe code expires in 15 minutes. If you did not request this, '
        'you can ignore this email.'
    )

    with smtplib.SMTP(
        current_app.config['MAIL_SERVER'],
        current_app.config['MAIL_PORT'],
        timeout=10,
    ) as server:
        server.ehlo()
        if current_app.config.get('MAIL_USE_TLS'):
            server.starttls(context=ssl.create_default_context())
            server.ehlo()
        server.login(
            current_app.config['MAIL_USERNAME'],
            current_app.config['MAIL_PASSWORD'],
        )
        server.send_message(message)
