from app.database import engine
from sqlalchemy import text

try:
    with engine.connect() as conn:
        conn.execute(text('ALTER TABLE email_inbox ADD COLUMN suggested_reply TEXT'))
        conn.commit()
        print('Column added successfully')
except Exception as e:
    print(f'Error or column already exists: {e}')
