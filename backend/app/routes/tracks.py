from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    status
)
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.base import get_db
from app.models.music import Track
from app.schemas.music import TrackOut
from app.services.audio_stream import (
    build_audio_stream_response,
    resolve_safe_file
)

router = APIRouter(prefix="/api/tracks", tags=["Tracks"])

def _to_track_out(track: Track) -> TrackOut:
    cover_url = f"/covers/{track.cover_filename}" if track.cover_filename else ""
    return TrackOut(
        id=track.id,
        title=track.title,
        artist=track.artist,
        album=track.album,
        genre=track.genre,
        duration_seconds=track.duration_seconds,
        accent_color=track.accent_color,
        cover_url=cover_url,
        stream_url=f"/api/tracks/{track.id}/stream",
    )
@router.get("", response_model=list[TrackOut])
def list_tracks(
    q: str = Query(default="", max_length=100),
    db: Session = Depends(get_db),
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
    tracks = db.scalars(stmt).all()
    return [_to_track_out(t) for t in tracks]
@router.get("/{track_id}/stream")
def stream_track(track_id: int, request: Request, db: Session = Depends(get_db)):
    track = db.scalar(select(Track).where(Track.id == track_id, Track.is_active.is_(True)))
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Canción no encontrada.")
    file_path = resolve_safe_file(settings.music_dir, track.audio_filename)
    return build_audio_stream_response(file_path, request)