from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.database.base import Base, engine
from app.models import music  # noqa: F401
from app.routes import auth, library, playlists, tracks


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.music_dir.mkdir(parents=True, exist_ok=True)
    settings.covers_dir.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/covers", StaticFiles(directory=settings.covers_dir, check_dir=False), name="covers")

app.include_router(auth.router)
app.include_router(tracks.router)
app.include_router(library.router)
app.include_router(playlists.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name}