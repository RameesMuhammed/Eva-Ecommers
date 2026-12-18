import smtplib
from email.message import EmailMessage
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import EmailNotification

settings = get_settings()


def send_email_notification(
    db: Session,
    event_type: str,
    recipient_email: str,
    subject: str,
    body_text: str,
    channel: str = "customer",
) -> EmailNotification:
    """
    Sends transactional email via configured SMTP or records it as logged_dev
    so delivery can be audited and never silently assumed working.
    """
    status = "logged_dev"
    error_message = None

    from_addr = (
        settings.SMTP_FROM_CUSTOMER
        if channel == "customer"
        else settings.SMTP_FROM_INTERNAL
    )

    if settings.SMTP_HOST:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = from_addr
            msg["To"] = recipient_email
            msg.set_content(body_text)

            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.starttls()
                if settings.SMTP_USER and settings.SMTP_PASSWORD:
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
            status = "sent"
        except Exception as exc:
            status = "failed"
            error_message = str(exc)

    record = EmailNotification(
        channel=channel,
        event_type=event_type,
        recipient_email=recipient_email,
        subject=subject,
        body_text=body_text,
        status=status,
        error_message=error_message,
    )
    db.add(record)
    return record
