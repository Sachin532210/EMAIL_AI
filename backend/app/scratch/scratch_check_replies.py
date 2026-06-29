from app.database import engine
from sqlalchemy import text
import json

try:
    with engine.connect() as conn:
        res = conn.execute(text('SELECT subject, suggested_reply FROM email_inbox LIMIT 5')).fetchall()
        for r in res:
            print(f"Subj: {r[0][:30]} | Reply: {r[1][:50]}")
except Exception as e:
    print('Error:', e)
