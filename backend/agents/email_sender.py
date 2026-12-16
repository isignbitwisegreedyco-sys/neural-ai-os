"""Level-3-gated email dispatch (Gmail API OAuth, Gmail SMTP App Password, or Gmail Compose URL)."""
from __future__ import annotations

import base64
import json
import os
import smtplib
import urllib.parse
import urllib.request
from email.message import EmailMessage
from typing import Any, Dict


def build_gmail_compose_url(to_email: str, subject: str, body: str) -> str:
    """Build a direct Gmail web compose URL when automated sending is not configured."""
    params = urllib.parse.urlencode({
        "view": "cm",
        "fs": "1",
        "to": (to_email or "").strip(),
        "su": (subject or "").strip(),
        "body": (body or "").strip(),
    })
    return f"https://mail.google.com/mail/?{params}"


def send_ready_email(
    to_email: str,
    subject: str,
    body: str,
    confirm_level3: bool = False,
    gmail_access_token: str = "",
    smtp_email: str = "",
    smtp_password: str = "",
) -> Dict[str, Any]:
    """Dispatch an approved application/referral email, or return an honest fallback."""
    if not confirm_level3:
        raise PermissionError("Level 3 explicit confirmation is required before sending an external email.")

    clean_subject = (subject or "").strip()
    clean_body = (body or "").strip()
    clean_to = (to_email or "").strip()
    if not clean_subject or not clean_body:
        raise ValueError("Email subject and body are required.")

    compose_url = build_gmail_compose_url(clean_to, clean_subject, clean_body)
    if not clean_to:
        return {
            "sent": False,
            "status": "linkedin_or_manual",
            "to_email": "",
            "compose_url": compose_url,
            "detail": "No public email address was found for this contact; use the LinkedIn outreach note or enter an email.",
        }

    token = (gmail_access_token or os.getenv("GMAIL_ACCESS_TOKEN", "")).strip()
    if token:
        msg = EmailMessage()
        msg["To"] = clean_to
        msg["Subject"] = clean_subject
        msg.set_content(clean_body)
        raw_b64 = base64.urlsafe_b64encode(msg.as_bytes()).decode("ascii")
        req = urllib.request.Request(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            data=json.dumps({"raw": raw_b64}).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                payload = json.loads(resp.read().decode("utf-8", errors="replace"))
            return {
                "sent": True,
                "status": "sent_via_gmail_api",
                "to_email": clean_to,
                "message_id": payload.get("id", ""),
                "compose_url": compose_url,
            }
        except Exception as exc:
            return {
                "sent": False,
                "status": "gmail_api_failed",
                "to_email": clean_to,
                "compose_url": compose_url,
                "detail": f"Gmail API send failed: {exc}",
            }

    sender_email = (smtp_email or os.getenv("GMAIL_SMTP_EMAIL", "")).strip()
    sender_pass = (smtp_password or os.getenv("GMAIL_APP_PASSWORD", "")).strip()
    if sender_email and sender_pass:
        msg = EmailMessage()
        msg["From"] = sender_email
        msg["To"] = clean_to
        msg["Subject"] = clean_subject
        msg.set_content(clean_body)
        try:
            with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=12) as server:
                server.login(sender_email, sender_pass)
                server.send_message(msg)
            return {
                "sent": True,
                "status": "sent_via_smtp",
                "to_email": clean_to,
                "compose_url": compose_url,
            }
        except Exception as exc:
            return {
                "sent": False,
                "status": "smtp_failed",
                "to_email": clean_to,
                "compose_url": compose_url,
                "detail": f"Gmail SMTP send failed: {exc}",
            }

    return {
        "sent": False,
        "status": "compose_fallback",
        "to_email": clean_to,
        "compose_url": compose_url,
        "detail": "Gmail OAuth token or SMTP App Password not configured; open the pre-filled Gmail compose link.",
    }
