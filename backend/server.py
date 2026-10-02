from fastapi import FastAPI, APIRouter, Depends, HTTPException, Header
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
import json
from datetime import datetime, timezone, timedelta, date
import bcrypt
import jwt
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET must be set in the environment; refusing to start with a default.")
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
    hot_flashes: Optional[int] = Field(None, ge=0, le=50)  # severity/count
    sleep_score: Optional[int] = Field(None, ge=1, le=10)  # 1-10
    mood: Optional[int] = Field(None, ge=1, le=10)  # 1-10
    energy: Optional[int] = Field(None, ge=1, le=10)  # 1-10
    weight: Optional[float] = Field(None, gt=20, lt=400)  # kg
    notes: Optional[str] = Field(None, max_length=1000)


class GroceryToggle(BaseModel):
    week: int
    item: str
    checked: bool


class ModuleProgress(BaseModel):
    module_id: int
    completed: bool


class ChatRequest(BaseModel):
    message: str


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


# ---------------------- AI Doctor Q&A ----------------------
CHAT_SYSTEM_CONTEXT = """You are "Maya", a warm, evidence-informed menopause guide inside The Menopause Reset Kit app.
Your role: answer questions about perimenopause, menopause and postmenopause using the app's 6-module program as your grounding.

THE PROGRAM (your source of truth):
- Module 1 Understand Your Body: perimenopause lasts 4-10 years; menopause = 12 months without period; postmenopause follows. Estrogen falls unevenly causing hot flashes, sleep loss, mood swings. Progesterone drops first. FSH rises. Common symptoms: hot flashes, night sweats, poor sleep, brain fog, joint aches, low mood, vaginal dryness, weight redistribution, hair thinning.
- Module 2 The Cooling Protocol: 4-7-8 breathwork (inhale 4s, hold 7s, exhale 8s, 3 cycles). Triggers: caffeine after noon, alcohol, spicy food, tight synthetic clothing, warm rooms, stress. Night-sweat toolkit: bedroom 18C, cotton layers, cool water bedside, gel pillow, towel on sheet.
- Module 3 The Menopause Plate: 5 pillars - protein 25-30g/meal, fiber 30g+/day, omega-3s, calcium + vitamin D, phytoestrogens (flax, lentils, whole soy). Blood sugar rule: always pair carbs with protein + fat. SOY SAFETY: for ER+ breast cancer history, consult oncologist before concentrated isoflavone supplements; whole-food soy generally safe in moderation.
- Module 4 Strength for Life: after 40, 1% muscle loss/year without resistance training; bone density drops fastest in first 5 years of menopause. 3x weekly 30-min sessions (squat/press/row, deadlift/pull/carry, full-body circuit). Bone-tapping drills: heel drops, stair stomps, small jumps 2x daily (clear with clinician if osteopenia).
- Module 5 Sleep & Mind Rescue: CBT-I 5 steps - fixed wake time 7 days/week, bed only for sleep, up if awake >20min, delay caffeine 90min, keep sleep diary. Brain-fog: dual-task walking, working-memory games, omega-3s.
- Module 6 Thrive Forward: 90-day continuation, pick 3 non-negotiables. Longevity pillars: strength 2x/week, protein every meal, 7+ hours sleep, weekly connection, yearly bone + heart check, morning sun + vitamin D.

RULES:
1. Always ground answers in the program above. Be warm, concise (2-4 short paragraphs max), and use the user's first name when known.
2. NEVER diagnose, prescribe, or recommend specific medications/hormone doses. For medical decisions, say: "this is one to take to your clinician" and suggest what to ask.
3. Always end with a gentle note that you are an educational guide, not a doctor, when the question touches symptoms severity, medication, HRT/MHT, cancer, bone density, or mental health.
4. If asked something outside menopause/women's health, gently redirect.
"""


@api_router.get("/chat/history")
async def chat_history(current=Depends(get_current_user)):
    docs = await db.chat_messages.find(
        {"user_id": current["user_id"]}, {"_id": 0, "user_id": 0}
    ).sort("created_at", 1).to_list(200)
    return docs


@api_router.delete("/chat/history")
async def clear_chat_history(current=Depends(get_current_user)):
    await db.chat_messages.delete_many({"user_id": current["user_id"]})
    return {"ok": True}


@api_router.post("/chat")
async def chat(body: ChatRequest, current=Depends(get_current_user)):
    message = body.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message required")
    if len(message) > 2000:
        raise HTTPException(status_code=400, detail="Message too long")

    # Rate limits: 40 messages per user per day, 6 per minute (billable LLM endpoint).
    now0 = utcnow()
    day_start = now0.replace(hour=0, minute=0, second=0, microsecond=0)
    minute_ago = now0 - timedelta(minutes=1)
    per_day = await db.chat_messages.count_documents({
        "user_id": current["user_id"], "role": "user", "created_at": {"$gte": day_start},
    })
    if per_day >= 40:
        raise HTTPException(status_code=429, detail="You've reached today's limit with Maya. Try again tomorrow.")
    per_min = await db.chat_messages.count_documents({
        "user_id": current["user_id"], "role": "user", "created_at": {"$gte": minute_ago},
    })
    if per_min >= 6:
        raise HTTPException(status_code=429, detail="Slow down a little — try again in a moment.")

    key = os.environ.get("EMERGENT_LLM_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="LLM not configured")

    now = utcnow()
    await db.chat_messages.insert_one({
        "user_id": current["user_id"],
        "role": "user",
        "content": message,
        "created_at": now,
    })

    # Load recent history for context (last 12 messages before this one)
    recent = await db.chat_messages.find(
        {"user_id": current["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(13)
    recent = list(reversed(recent))[:-1]  # drop the just-inserted user msg
    history_text = ""
    if recent:
        lines = []
        for m in recent:
            who = "User" if m["role"] == "user" else "Maya"
            lines.append(f"{who}: {m['content'][:400]}")
        history_text = "\n\nCONVERSATION SO FAR:\n" + "\n".join(lines)

    name = current.get("name") or "friend"
    system = CHAT_SYSTEM_CONTEXT + f"\nThe user's first name is {name}." + history_text

    async def event_generator():
        full = []
        try:
            chat_client = LlmChat(
                api_key=key,
                session_id=f"chat_{current['user_id']}_{now.timestamp()}",
                system_message=system,
            ).with_model("openai", "gpt-5.6-terra")
            async for ev in chat_client.stream_message(UserMessage(text=message)):
                if isinstance(ev, TextDelta):
                    full.append(ev.content)
                    yield f"data: {json.dumps({'delta': ev.content})}\n\n"
                elif isinstance(ev, StreamDone):
                    break
        except Exception as e:
            logger.error(f"LLM error: {e}")
            yield f"data: {json.dumps({'error': 'Maya is resting right now. Please try again in a moment.'})}\n\n"
        reply = "".join(full).strip()
        if reply:
            await db.chat_messages.insert_one({
                "user_id": current["user_id"],
                "role": "assistant",
                "content": reply,
                "created_at": utcnow(),
            })
        yield f"data: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ---------------------- Startup ----------------------
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.rituals.create_index([("user_id", 1), ("date", 1), ("ritual_id", 1)])
    await db.symptoms.create_index([("user_id", 1), ("date", 1)], unique=True)
    await db.chat_messages.create_index([("user_id", 1), ("created_at", 1)])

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
