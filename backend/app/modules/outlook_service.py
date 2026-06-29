class OutlookService:
    def __init__(self):
        # Placeholder for Outlook authentication and API client initialization
        self.is_authenticated = False

    def authenticate(self, token: str):
        self.is_authenticated = True
        return True

    def fetch_recent_emails(self, limit: int = 10):
        # Placeholder for fetching emails from Microsoft Graph API
        return [
            {
                "message_id": f"outlook_msg_{i}",
                "subject": f"Outlook Email {i}",
                "sender": f"user{i}@example.com",
                "body": f"This is an Outlook email body {i}. PO-987654 attached.",
                "provider": "outlook"
            }
            for i in range(limit)
        ]
