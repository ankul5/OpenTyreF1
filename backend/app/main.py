from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base, ensure_columns
from app.routers.health import router as health_router
from app.routers.drivers import router as drivers_router
from app.routers.sessions import router as sessions_router
from app.routers.live import router as live_router
from app.routers.races import router as races_router
from app.routers.telemetry import router as telemetry_router
from app.routers.strategy import router as strategy_router
from app.routers.ai import router as ai_router
from app.routers.admin import router as admin_router
from app.services.session_sync import start_background_sync
from app.services import pitwall as pitwall_service
from app.config import HOST, PORT

# Create database tables automatically if missing
Base.metadata.create_all(bind=engine)

# create_all only creates missing tables — it never ALTERs an existing one.
# Columns added to a model after its table already has data need this instead.
ensure_columns("races", {
    "country": "TEXT",
    "locality": "TEXT",
    "race_time": "TEXT",
    "lat": "REAL",
    "lng": "REAL",
    "schedule_json": "TEXT",
})

app = FastAPI(
    title="OpenTyreF1 Backend API",
    description="FastAPI Backend for OpenTyreF1 F1 Strategy & Telemetry Application",
    version="1.0.0"
)

# Configure CORS for Expo / Expo Go frontend accessibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(health_router)
app.include_router(drivers_router)
app.include_router(sessions_router)
app.include_router(live_router)
app.include_router(races_router)
app.include_router(telemetry_router)
app.include_router(strategy_router)
app.include_router(ai_router)
app.include_router(admin_router)

# Keeps the dataset current without a manual CLI run or redeploy — see
# app/services/session_sync.py. Runs once immediately in a daemon thread,
# then on its own schedule; never blocks the app from serving requests.
start_background_sync()


def _warm_pitwall_caches() -> None:
    """Eagerly populate the five pitwall module-level caches.

    Each cache is computed lazily on the first request to its module
    (3-13 s cold, then fast). Warming them here at startup in a separate
    thread means the first real user request arrives at the already-hot path
    rather than waiting for a multi-second computation. The thread is a daemon
    so it never delays shutdown.
    """
    import threading
    import logging
    from app.database import SessionLocal

    log = logging.getLogger(__name__)

    def _warm():
        db = SessionLocal()
        try:
            log.info("[pitwall] warming caches...")
            pitwall_service._sc_outcome_stats(db)
            log.info("[pitwall] SC outcome stats ready")
            pitwall_service._red_flag_count(db)
            log.info("[pitwall] red flag count ready")
            pitwall_service._crossover_base_rates(db)
            log.info("[pitwall] crossover base rates ready")
            pitwall_service._overtake_base_rates(db)
            log.info("[pitwall] overtake base rates ready")
            pitwall_service._hazard_rates(db)
            log.info("[pitwall] hazard rates ready — all caches warm")
        except Exception as exc:  # noqa: BLE001
            log.warning("[pitwall] cache warming failed (non-fatal): %s", exc)
        finally:
            db.close()

    t = threading.Thread(target=_warm, daemon=True, name="pitwall-cache-warmer")
    t.start()

_warm_pitwall_caches()

@app.get("/")
def read_root():
    return {
        "message": "OpenTyreF1 Backend Engine Online",
        "docs": "/docs",
        "health": "/api/health"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=HOST, port=PORT, reload=True)
