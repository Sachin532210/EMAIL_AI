import httpx
import asyncio

async def main():
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get("http://localhost:8000/api/emails/")
            print("Status:", response.status_code)
            print("Data:", response.text[:200])
        except Exception as e:
            print("Error:", e)

asyncio.run(main())
