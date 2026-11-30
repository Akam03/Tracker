"""Send a Daily Tracker reminder email via Gmail SMTP.

Configuration (GitHub repository secrets / variables):
  GMAIL_ADDRESS       secret   - Gmail account that sends the email
  GMAIL_APP_PASSWORD  secret   - 16-character Gmail App Password (not your normal password)
  REMINDER_TO         secret   - optional; recipient (defaults to GMAIL_ADDRESS)
  TRACKER_URL         variable - optional; link to your hosted tracker
"""
import os
import smtplib
import sys
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

IST = timezone(timedelta(hours=5, minutes=30))

KIND = sys.argv[1] if len(sys.argv) > 1 else "review"
sender = (os.environ.get("GMAIL_ADDRESS") or "").strip()
password = (os.environ.get("GMAIL_APP_PASSWORD") or "").replace(" ", "")

missing = [n for n, v in (("GMAIL_ADDRESS", sender), ("GMAIL_APP_PASSWORD", password)) if not v]
if missing:
    sys.exit(
        "Missing secret(s): " + ", ".join(missing) + ".\n"
        "Add them under Settings -> Secrets and variables -> Actions -> 'Secrets' tab -> "
        "'New repository secret' (not the Variables tab, not an Environment secret)."
    )
if len(password) != 16:
    print("Warning: GMAIL_APP_PASSWORD is not 16 characters. Use a Google App Password, not your normal password.")
to = (os.environ.get("REMINDER_TO") or "").strip() or sender
url = (os.environ.get("TRACKER_URL") or "").strip()

now = datetime.now(IST)
today = now.strftime("%A, %d %B")
tomorrow = (now + timedelta(days=1)).strftime("%A, %d %B")

if KIND == "plan":
    subject = f"📝 Last call: plan your goals for {tomorrow}"
    lines = [
        "Before you sleep, set yourself up for tomorrow:",
        "",
        f"  • Write your goals for {tomorrow}",
        "  • Star your Big 3 priorities",
        "  • Bring over anything unfinished from today",
        "",
        "Five minutes tonight makes tomorrow easier.",
    ]
else:
    subject = f"🌙 How did today go? Review {today}"
    lines = [
        "Time for your end-of-day check-in:",
        "",
        "  • Mark each goal Done / Partial / Missed",
        "  • Write 3 things you were grateful for today",
        "  • Note your biggest win and one lesson",
        "",
        "Then plan tomorrow while it's fresh.",
    ]

if url:
    lines += ["", f"Open your tracker: {url}"]
lines += ["", "— Daily Tracker"]

msg = EmailMessage()
msg["Subject"] = subject
msg["From"] = f"Daily Tracker <{sender}>"
msg["To"] = to
msg.set_content("\n".join(lines))

try:
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30) as smtp:
        smtp.login(sender, password)
        smtp.send_message(msg)
except smtplib.SMTPAuthenticationError:
    sys.exit(
        "Gmail rejected the login. Check that GMAIL_ADDRESS is correct and GMAIL_APP_PASSWORD is an "
        "App Password from https://myaccount.google.com/apppasswords (2-Step Verification must be on)."
    )

print(f"Sent '{KIND}' reminder.")
