import httpx
import asyncio
import urllib.parse

async def main():
    email = "sachin532210@gmail.com"
    safe_email = urllib.parse.quote(email)
    url = f"http://localhost:8000/api/emails/sync?email={safe_email}"
    print("Syncing...", url)
    
    async with httpx.AsyncClient(timeout=120.0) as client:
        try:
            response = await client.post(url)
            print("Status:", response.status_code)
            print("Data:", response.json())
        except Exception as e:
            print("Error:", e)

asyncio.run(main())
