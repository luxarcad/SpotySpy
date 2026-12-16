from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user, get_optional_user, get_stream_user
from app.database.base import get_db
from app.models.music import Favorite, ListeningHistory, Track, User
from app.schemas.music import ScanResultOut, TrackOut
from app.services.audio_stream import build_audio_stream_response, resolve_safe_file
from app.services.library_importer import save_uploaded_track, sync_music_directory


router = APIRouter(prefix="/api/tracks", tags=["Tracks"])


def serialize_tracks_for_user(
    db: Session,
    tracks: list[Track],
    user: User | None,
) -> list[TrackOut]:
    favorite_ids: set[int] = set()
    positions: dict[int, int] = {}

    if user and tracks:
        track_ids = [t.id for t in tracks]
        favorite_ids = set(
            db.scalars(
                select(Favorite.track_id).where(
                    Favorite.user_id == user.id,
                    Favorite.track_id.in_(track_ids),
                )
            ).all()
        )
        history_rows = db.execute(
            select(ListeningHistory.track_id, ListeningHistory.last_position_seconds).where(
                ListeningHistory.user_id == user.id,
                ListeningHistory.track_id.in_(track_ids),
            )
        ).all()
        positions = {tid: pos for tid, pos in history_rows}

    return [
        TrackOut(
            id=t.id,
            title=t.title,
            artist=t.artist,
            album=t.album,
            genre=t.genre,
            duration_seconds=t.duration_seconds,
            accent_color=t.accent_color,
            cover_url=f"/covers/{t.cover_filename}" if t.cover_filename else "",
            stream_url=f"/api/tracks/{t.id}/stream",
            is_favorite=t.id in favorite_ids,
            last_position_seconds=positions.get(t.id, 0),
        )
        for t in tracks
    ]


@router.get("", response_model=list[TrackOut])
def list_tracks(
    q: str = Query(default="", max_length=100),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    stmt = select(Track).where(Track.is_active.is_(True)).order_by(Track.title.asc())
    term = q.strip()
    if term:
        pattern = f"%{term}%"
        stmt = stmt.where(
            or_(
                Track.title.ilike(pattern),
                Track.artist.ilike(pattern),
                Track.album.ilike(pattern),
            )
        )
    tracks = list(db.scalars(stmt).all())
    return serialize_tracks_for_user(db, tracks, current_user)


@router.post("/upload", response_model=TrackOut, status_code=status.HTTP_201_CREATED)
def upload_track(
    audio: UploadFile = File(...),
    cover: UploadFile | None = File(default=None),
    title: str | None = Form(default=None),
    artist: str | None = Form(default=None),
    album: str | None = Form(default=None),
    genre: str | None = Form(default=None),
    accent_color: str | None = Form(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    track = save_uploaded_track(
        db,
        audio_file=audio,
        cover_file=cover,
        title=title,
        artist=artist,
        album=album,
        genre=genre,
        accent_color=accent_color,
    )
    return serialize_tracks_for_user(db, [track], _current_user)[0]


@router.post("/scan", response_model=ScanResultOut)
def scan_library(
    default_artist: str = Query(default="Arata69", max_length=120),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    return sync_music_directory(db, default_artist=default_artist)


@router.get("/{track_id}/stream")
def stream_track(
    track_id: int,
    request: Request,
    db: Session = Depends(get_db),
    _stream_user: User = Depends(get_stream_user),
):
    track = db.scalar(select(Track).where(Track.id == track_id, Track.is_active.is_(True)))
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Canción no encontrada.")

    file_path = resolve_safe_file(settings.music_dir, track.audio_filename)
    return build_audio_stream_response(file_path, request)