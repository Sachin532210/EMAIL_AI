import os
from dotenv import load_dotenv

# Load environment variables before anything else
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from .database import engine, Base
from .routers import auth, emails, dashboard, erp
from .models import user, email

# Create the database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Executive AI Email Copilot API",
    description="API for AI-driven email categorization, priority scoring, and ERP integration",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add Session Middleware required for Authlib
SECRET_KEY = os.environ.get("SECRET_KEY", "fallback-secret-key-if-not-found")
app.add_middleware(
    SessionMiddleware, 
    secret_key=SECRET_KEY, 
    max_age=3600,
    same_site="lax"
)

# Include routers
app.include_router(auth.router)
app.include_router(emails.router)
app.include_router(dashboard.router)
app.include_router(erp.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the Executive AI Email Copilot API"}
