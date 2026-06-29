from app.database import engine
from sqlalchemy import text

try:
    with engine.connect() as conn:
        res = conn.execute(text('SELECT COUNT(*) FROM email_inbox')).scalar()
        print('Count:', res)
except Exception as e:
    print('Error:', e)
