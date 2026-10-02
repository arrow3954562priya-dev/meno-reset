from fastapi import FastAPI, APIRouter, Depends, HTTPException, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta, date
import bcrypt
import jwt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET", "menoreset-dev-secret-change-in-prod-9f8a7b6c")
JWT_ALGO = "HS256"
JWT_EXP_DAYS = 30

app = FastAPI()
api_router = APIRouter(prefix="/api")

logger = logging.getLogger(__name__)


# ---------------------- Models ----------------------
class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class SessionRequest(BaseModel):
    session_id: str


class UserPublic(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    menopause_stage: Optional[str] = None
    start_date: str
    created_at: str


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class RitualToggle(BaseModel):
    module_id: int
    ritual_id: str
    date: str  # YYYY-MM-DD
    checked: bool


class SymptomLog(BaseModel):
    date: str  # YYYY-MM-DD
    hot_flashes: Optional[int] = None  # 0-10 severity
    sleep_score: Optional[int] = None  # 1-10
    mood: Optional[int] = None  # 1-10
    energy: Optional[int] = None  # 1-10
    weight: Optional[float] = None  # kg
    notes: Optional[str] = None


class GroceryToggle(BaseModel):
    week: int
    item: str
    checked: bool


class ModuleProgress(BaseModel):
    module_id: int
    completed: bool


# ---------------------- Helpers ----------------------
def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def create_jwt(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "iat": utcnow(),
        "exp": utcnow() + timedelta(days=JWT_EXP_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def resolve_jwt_user(token: str) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        uid = payload.get("sub")
        if not uid:
            return None
        return await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0})
    except Exception:
        return None


async def resolve_session_user(token: str) -> Optional[Dict[str, Any]]:
    sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not sess:
        return None
    exp = sess.get("expires_at")
    if isinstance(exp, datetime):
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < utcnow():
            return None
    return await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0, "password_hash": 0})


async def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    user = await resolve_jwt_user(token)
    if not user:
        user = await resolve_session_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


def user_public(u: Dict[str, Any]) -> UserPublic:
    return UserPublic(
        user_id=u["user_id"],
        email=u["email"],
        name=u.get("name", ""),
        picture=u.get("picture"),
        menopause_stage=u.get("menopause_stage"),
        start_date=u.get("start_date") or utcnow().date().isoformat(),
        created_at=(u.get("created_at") or utcnow()).isoformat() if isinstance(u.get("created_at"), datetime) else (u.get("created_at") or utcnow().isoformat()),
    )


# ---------------------- Auth Routes ----------------------
@api_router.post("/auth/signup", response_model=AuthResponse)
async def signup(req: SignupRequest):
    existing = await db.users.find_one({"email": req.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    uid = f"user_{uuid.uuid4().hex[:12]}"
    now = utcnow()
    user_doc = {
        "user_id": uid,
        "email": req.email.lower(),
        "name": req.name.strip(),
        "password_hash": hash_password(req.password),
        "picture": None,
        "menopause_stage": None,
        "start_date": now.date().isoformat(),
        "created_at": now,
        "auth_provider": "password",
    }
    await db.users.insert_one(user_doc)
    token = create_jwt(uid)
    return AuthResponse(token=token, user=user_public(user_doc))


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(req: LoginRequest):
    u = await db.users.find_one({"email": req.email.lower()})
    if not u or not u.get("password_hash") or not verify_password(req.password, u["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_jwt(u["user_id"])
    return AuthResponse(token=token, user=user_public(u))


@api_router.post("/auth/session", response_model=AuthResponse)
async def auth_session(req: SessionRequest):
    # Emergent Google OAuth exchange
    async with httpx.AsyncClient(timeout=15.0) as hc:
        resp = await hc.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": req.session_id},
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    data = resp.json()
    email = (data.get("email") or "").lower()
    name = data.get("name") or email.split("@")[0]
    picture = data.get("picture")
    session_token = data.get("session_token")
    if not email or not session_token:
        raise HTTPException(status_code=401, detail="Invalid session data")

    now = utcnow()
    u = await db.users.find_one({"email": email})
    if not u:
        uid = f"user_{uuid.uuid4().hex[:12]}"
        u = {
            "user_id": uid,
            "email": email,
            "name": name,
            "password_hash": None,
            "picture": picture,
            "menopause_stage": None,
            "start_date": now.date().isoformat(),
            "created_at": now,
            "auth_provider": "google",
        }
        await db.users.insert_one(u)
    else:
        # update picture if changed
        await db.users.update_one(
            {"user_id": u["user_id"]},
            {"$set": {"picture": picture or u.get("picture"), "name": u.get("name") or name}},
        )

    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": u["user_id"],
        "created_at": now,
        "expires_at": now + timedelta(days=7),
    })
    return AuthResponse(token=session_token, user=user_public(u))


@api_router.get("/auth/me", response_model=UserPublic)
async def me(current=Depends(get_current_user)):
    return user_public(current)


# ---------------------- Rituals & Progress ----------------------
@api_router.get("/rituals")
async def get_rituals(d: Optional[str] = None, current=Depends(get_current_user)):
    today = d or utcnow().date().isoformat()
    docs = await db.rituals.find(
        {"user_id": current["user_id"], "date": today}, {"_id": 0}
    ).to_list(500)
    return {"date": today, "entries": docs}


@api_router.post("/rituals/toggle")
async def toggle_ritual(body: RitualToggle, current=Depends(get_current_user)):
    await db.rituals.update_one(
        {
            "user_id": current["user_id"],
            "module_id": body.module_id,
            "ritual_id": body.ritual_id,
            "date": body.date,
        },
        {"$set": {"checked": body.checked, "updated_at": utcnow()}},
        upsert=True,
    )
    return {"ok": True}


@api_router.get("/progress")
async def get_progress(current=Depends(get_current_user)):
    modules = await db.module_progress.find(
        {"user_id": current["user_id"]}, {"_id": 0}
    ).to_list(100)
    # Streak: count distinct days with at least one ritual checked
    pipeline = [
        {"$match": {"user_id": current["user_id"], "checked": True}},
        {"$group": {"_id": "$date"}},
        {"$sort": {"_id": -1}},
    ]
    distinct_days = [d["_id"] async for d in db.rituals.aggregate(pipeline)]
    streak = compute_streak(distinct_days)
    start_date = current.get("start_date") or utcnow().date().isoformat()
    try:
        sd = date.fromisoformat(start_date)
        day_number = (utcnow().date() - sd).days + 1
    except Exception:
        day_number = 1
    return {
        "modules": modules,
        "streak": streak,
        "day_number": max(1, day_number),
        "distinct_days": distinct_days[:30],
    }


def compute_streak(dates_desc: List[str]) -> int:
    if not dates_desc:
        return 0
    try:
        today = utcnow().date()
        set_dates = {date.fromisoformat(d) for d in dates_desc}
        streak = 0
        cur = today
        if cur not in set_dates:
            cur = cur - timedelta(days=1)
            if cur not in set_dates:
                return 0
        while cur in set_dates:
            streak += 1
            cur = cur - timedelta(days=1)
        return streak
    except Exception:
        return 0


@api_router.post("/progress/module")
async def set_module(body: ModuleProgress, current=Depends(get_current_user)):
    await db.module_progress.update_one(
        {"user_id": current["user_id"], "module_id": body.module_id},
        {"$set": {"completed": body.completed, "updated_at": utcnow()}},
        upsert=True,
    )
    return {"ok": True}


# ---------------------- Symptom logs ----------------------
@api_router.post("/symptoms")
async def log_symptom(body: SymptomLog, current=Depends(get_current_user)):
    data = body.dict()
    update = {k: v for k, v in data.items() if v is not None and k != "date"}
    update["updated_at"] = utcnow()
    await db.symptoms.update_one(
        {"user_id": current["user_id"], "date": body.date},
        {"$set": update, "$setOnInsert": {"created_at": utcnow()}},
        upsert=True,
    )
    doc = await db.symptoms.find_one(
        {"user_id": current["user_id"], "date": body.date}, {"_id": 0}
    )
    return doc


@api_router.get("/symptoms")
async def list_symptoms(days: int = 30, current=Depends(get_current_user)):
    docs = await db.symptoms.find(
        {"user_id": current["user_id"]}, {"_id": 0}
    ).sort("date", -1).to_list(days)
    return list(reversed(docs))


@api_router.get("/symptoms/today")
async def today_symptom(current=Depends(get_current_user)):
    today = utcnow().date().isoformat()
    doc = await db.symptoms.find_one(
        {"user_id": current["user_id"], "date": today}, {"_id": 0}
    )
    return doc or {"date": today}


# ---------------------- Grocery (meal plan) ----------------------
@api_router.get("/grocery")
async def get_grocery(current=Depends(get_current_user)):
    docs = await db.grocery.find(
        {"user_id": current["user_id"]}, {"_id": 0}
    ).to_list(500)
    return docs


@api_router.post("/grocery/toggle")
async def toggle_grocery(body: GroceryToggle, current=Depends(get_current_user)):
    await db.grocery.update_one(
        {"user_id": current["user_id"], "week": body.week, "item": body.item},
        {"$set": {"checked": body.checked, "updated_at": utcnow()}},
        upsert=True,
    )
    return {"ok": True}


# ---------------------- Startup ----------------------
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.rituals.create_index([("user_id", 1), ("date", 1), ("ritual_id", 1)])
    await db.symptoms.create_index([("user_id", 1), ("date", 1)], unique=True)

    # Seed demo user
    demo_email = "sara@example.com"
    existing = await db.users.find_one({"email": demo_email})
    if not existing:
        now = utcnow()
        start = (now - timedelta(days=3)).date().isoformat()
        uid = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": uid,
            "email": demo_email,
            "name": "Sara",
            "password_hash": hash_password("password123"),
            "picture": None,
            "menopause_stage": "perimenopause",
            "start_date": start,
            "created_at": now,
            "auth_provider": "password",
        })
        # Seed a bit of history
        for i in range(1, 6):
            d = (now - timedelta(days=i)).date().isoformat()
            await db.symptoms.update_one(
                {"user_id": uid, "date": d},
                {"$set": {
                    "hot_flashes": max(0, 6 - i),
                    "sleep_score": 5 + i % 4,
                    "mood": 5 + i % 3,
                    "energy": 4 + i % 4,
                    "weight": 68.0 - (i * 0.1),
                    "updated_at": now,
                }},
                upsert=True,
            )
        for i in range(1, 4):
            d = (now - timedelta(days=i)).date().isoformat()
            await db.rituals.update_one(
                {"user_id": uid, "module_id": 1, "ritual_id": "hydrate", "date": d},
                {"$set": {"checked": True, "updated_at": now}},
                upsert=True,
            )


@api_router.get("/")
async def root():
    return {"message": "Menopause Reset Kit API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
