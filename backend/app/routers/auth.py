import os
import urllib.parse
from fastapi import APIRouter, Request, Depends
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from authlib.integrations.starlette_client import OAuth
from dotenv import load_dotenv
from ..database import get_db
from ..models.user import UserAccount

load_dotenv()

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# Initialize OAuth
oauth = OAuth()

# ---------------------------------------------------------
# 1. Google (Gmail) OAuth Configuration
# ---------------------------------------------------------
oauth.register(
    name='google',
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    client_id=os.getenv('GMAIL_CLIENT_ID'),
    client_secret=os.getenv('GMAIL_CLIENT_SECRET'),
    client_kwargs={
        # Requesting email reading and sending permissions
        'scope': 'openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send'
    }
)

# ---------------------------------------------------------
# ---------------------------------------------------------
# 2. Microsoft (Outlook) OAuth Configuration
# ---------------------------------------------------------
oauth.register(
    name='microsoft',
    client_id=os.getenv('OUTLOOK_CLIENT_ID'),
    client_secret=os.getenv('OUTLOOK_CLIENT_SECRET'),
    authorize_url='https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    access_token_url='https://login.microsoftonline.com/common/oauth2/v2.0/token',
    jwks_uri='https://login.microsoftonline.com/common/discovery/v2.0/keys',
    client_kwargs={
        # Requesting offline access to get refresh tokens, plus mail read access
        'scope': 'openid email profile offline_access Mail.Read'
    }
)

# --- LOGIN ENDPOINTS ---

@router.get("/google/login")
async def google_login(request: Request):
    # This URL must match the Authorized Redirect URI you put in Google Cloud Console
    redirect_uri = "http://localhost:8000/api/auth/google/callback"
    return await oauth.google.authorize_redirect(request, redirect_uri, prompt='consent')

@router.get("/outlook/login")
async def outlook_login(request: Request):
    # This URL must match the Redirect URI you put in Azure Portal
    redirect_uri = "http://localhost:8000/api/auth/outlook/callback"
    return await oauth.microsoft.authorize_redirect(request, redirect_uri)

# --- CALLBACK ENDPOINTS ---

def save_or_update_user(db: Session, email: str, provider: str, access_token: str, refresh_token: str = None):
    user = db.query(UserAccount).filter(UserAccount.email == email).first()
    if user:
        user.access_token = access_token
        if refresh_token:
            user.refresh_token = refresh_token
        user.provider = provider
    else:
        user = UserAccount(
            email=email,
            provider=provider,
            access_token=access_token,
            refresh_token=refresh_token
        )
        db.add(user)
    db.commit()

@router.get("/google/callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    try:
        # Fetch the access token from Google
        token = await oauth.google.authorize_access_token(request)
        user_info = token.get('userinfo')
        
        email = user_info['email']
        access_token = token['access_token']
        refresh_token = token.get('refresh_token')

        # Save to database
        save_or_update_user(db, email, "google", access_token, refresh_token)
        
        # Redirect to frontend
        safe_email = urllib.parse.quote(email)
        return RedirectResponse(url=f"http://localhost:3000/dashboard?email={safe_email}&provider=google")
    except Exception as e:
        return {"error": str(e)}

@router.get("/outlook/callback")
async def outlook_callback(request: Request, db: Session = Depends(get_db)):
    try:
        # Fetch the access token from Microsoft
        token = await oauth.microsoft.authorize_access_token(request)
        user_info = token.get('userinfo')
        
        email = user_info.get('email') or user_info.get('preferred_username')
        access_token = token['access_token']
        refresh_token = token.get('refresh_token')

        # Save to database
        save_or_update_user(db, email, "microsoft", access_token, refresh_token)

        # Redirect to frontend
        safe_email = urllib.parse.quote(email)
        return RedirectResponse(url=f"http://localhost:3000/dashboard?email={safe_email}&provider=microsoft")
    except Exception as e:
        return {"error": str(e)}
