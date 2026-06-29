from app.database import engine
from sqlalchemy import text
import httpx
import asyncio

async def check_token():
    try:
        with engine.connect() as conn:
            res = conn.execute(text("SELECT email, access_token FROM user_account WHERE provider='google'")).fetchone()
            if not res:
                print("No google user found")
                return
            
            email, token = res
            print(f"Checking token for {email}...")
            
            async with httpx.AsyncClient() as client:
                r = await client.get(f"https://oauth2.googleapis.com/tokeninfo?access_token={token}")
                print(r.json())
    except Exception as e:
        print("Error:", e)

asyncio.run(check_token())
