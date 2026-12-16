import asyncio
import logging
import sys
from pathlib import Path

# Ensure compatible Windows event loop for psycopg and async drivers
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

# Ensure project root is in sys.path so 'contracts' is always importable
_REPO_ROOT = str(Path(__file__).resolve().parents[2])
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.deployments import router as deployments_router
from app.api.developers import router as developers_router
from app.api.graph import router as graph_router
from app.api.ledger import router as ledger_router
from app.api.projects import router as projects_router
from app.api.subscriptions import router as subscriptions_router
from app.api.voice import router as voice_router
from app.core.config import settings
from app.sandbox.runner import PREVIEWS_ROOT

# Configure structured logging for observability
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

app = FastAPI(
    title="Voice-to-Website AI Gateway",
    description="Enterprise Autonomous Web Generation & Human Deployment Platform",
    version="0.1.0",
)

# CORS Middleware Configuration
origins = settings.cors_origins if settings.cors_origins else ["http://localhost:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register v1 routes
app.include_router(auth_router, prefix="/api/v1")
app.include_router(voice_router, prefix="/api/v1")
app.include_router(graph_router, prefix="/api/v1")
app.include_router(projects_router, prefix="/api/v1")
app.include_router(developers_router, prefix="/api/v1")
app.include_router(deployments_router, prefix="/api/v1")
app.include_router(subscriptions_router, prefix="/api/v1")
app.include_router(ledger_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")

# Mount verified generated site previews (served cleanly in iframe & browser)
PREVIEWS_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/previews", StaticFiles(directory=str(PREVIEWS_ROOT), html=True), name="previews")

@app.get("/health", summary="Health Check")
@app.get("/healthz", summary="Health Check")
async def healthz():
    """Health check endpoint returning system status."""
    return {"status": "ok"}


@app.get("/", summary="API Root")
async def root():
    """Root info endpoint."""
    return {
        "service": "Voice-to-Website AI",
        "version": "0.1.0",
        "status": "online",
        "docs": "/docs",
    }
