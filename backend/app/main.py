"""Pakistan Property AI - FastAPI Application Entrypoint."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.agent.scheduler import start_scheduler, stop_scheduler
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import admin, auth, chat, inquiries, properties, sources, uploads
from app.seed import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure database tables exist and initial seed data is loaded
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(
    title="Pakistan Property AI API",
    description="Full-Stack AI-Powered Real Estate Marketplace Backend for Pakistan",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded property images
app.mount("/uploads", StaticFiles(directory=str(settings.upload_dir)), name="uploads")

app.include_router(auth.router)
app.include_router(properties.router)
app.include_router(inquiries.router)
app.include_router(chat.router)
app.include_router(sources.router)
app.include_router(admin.router)
app.include_router(uploads.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "Pakistan Property AI API",
        "database_mode": "postgresql" if settings.DATABASE_URL else "sqlite_local",
        "supabase_configured": bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY),
        "llm_configured": bool(settings.GEMINI_API_KEY or settings.OPENAI_API_KEY),
    }
