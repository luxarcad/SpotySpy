from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.database.base import get_db
from app.models.music import Favorite, ListeningHistory, Playlist, Track, User
from app.routes.tracks import serialize_tracks_for_user
from app.schemas.music import (
    FavoriteToggleOut,
    HistoryItemOut,
    HistoryRecordIn,
    StatsSummaryOut,
    TrackOut,
)


router = APIRouter(prefix="/api", tags=["Library"])


def _get_active_track(db: Session, track_id: int) -> Track:
    track = db.scalar(select(Track).where(Track.id == track_id, Track.is_active.is_(True)))
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Canción no encontrada.")
    return track


@router.get("/favorites", response_model=list[TrackOut])
def list_favorites(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tracks = list(
        db.scalars(
            select(Track)
            .join(Favorite, Favorite.track_id == Track.id)
            .where(Favorite.user_id == current_user.id, Track.is_active.is_(True))
            .order_by(Favorite.created_at.desc())
        ).all()
    )
    return serialize_tracks_for_user(db, tracks, current_user)


@router.post("/tracks/{track_id}/favorite", response_model=FavoriteToggleOut)
def toggle_favorite(
    track_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_active_track(db, track_id)
    existing = db.scalar(
        select(Favorite).where(
            Favorite.user_id == current_user.id,
            Favorite.track_id == track_id,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()
        return FavoriteToggleOut(track_id=track_id, is_favorite=False)

    db.add(Favorite(user_id=current_user.id, track_id=track_id))
    db.commit()
    return FavoriteToggleOut(track_id=track_id, is_favorite=True)


@router.post("/tracks/{track_id}/history", response_model=HistoryItemOut)
def record_history(
    track_id: int,
    payload: HistoryRecordIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    track = _get_active_track(db, track_id)

    entry = db.scalar(
        select(ListeningHistory)
        .where(
            ListeningHistory.user_id == current_user.id,
            ListeningHistory.track_id == track_id,
        )
        .with_for_update()
    )
    if entry is None:
        entry = ListeningHistory(
            user_id=current_user.id,
            track_id=track_id,
            play_count=1 if payload.counted_play else 0,
            last_position_seconds=payload.position_seconds,
        )
        db.add(entry)
    else:
        if payload.counted_play:
            entry.play_count += 1
        entry.last_position_seconds = payload.position_seconds

    db.commit()
    db.refresh(entry)
    track_out = serialize_tracks_for_user(db, [track], current_user)[0]
    return HistoryItemOut(
        track=track_out,
        play_count=entry.play_count,
        last_position_seconds=entry.last_position_seconds,
        last_played_at=entry.last_played_at,
    )


@router.get("/history", response_model=list[HistoryItemOut])
def list_history(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = list(
        db.scalars(
            select(ListeningHistory)
            .options(joinedload(ListeningHistory.track))
            .join(Track, ListeningHistory.track_id == Track.id)
            .where(ListeningHistory.user_id == current_user.id, Track.is_active.is_(True))
            .order_by(ListeningHistory.last_played_at.desc())
            .limit(limit)
        ).all()
    )
    serialized = {
        t.id: t
        for t in serialize_tracks_for_user(db, [r.track for r in rows], current_user)
    }
    return [
        HistoryItemOut(
            track=serialized[r.track_id],
            play_count=r.play_count,
            last_position_seconds=r.last_position_seconds,
            last_played_at=r.last_played_at,
        )
        for r in rows
    ]


@router.get("/stats/summary", response_model=StatsSummaryOut)
def user_stats_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = list(
        db.scalars(
            select(ListeningHistory)
            .options(joinedload(ListeningHistory.track))
            .join(Track, ListeningHistory.track_id == Track.id)
            .where(ListeningHistory.user_id == current_user.id, Track.is_active.is_(True))
            .order_by(ListeningHistory.play_count.desc(), ListeningHistory.last_played_at.desc())
        ).all()
    )
    total_plays = sum(r.play_count for r in rows)
    total_seconds = sum(r.play_count * (r.track.duration_seconds or 0) for r in rows)

    favorites_count = db.scalar(
        select(func.count(Favorite.id)).where(Favorite.user_id == current_user.id)
    ) or 0
    playlists_count = db.scalar(
        select(func.count(Playlist.id)).where(Playlist.user_id == current_user.id)
    ) or 0

    top_rows = [r for r in rows if r.play_count > 0][:5]
    serialized = {
        t.id: t
        for t in serialize_tracks_for_user(db, [r.track for r in top_rows], current_user)
    }

    return StatsSummaryOut(
        total_plays=total_plays,
        unique_tracks_played=sum(1 for r in rows if r.play_count > 0),
        estimated_minutes_listened=total_seconds // 60,
        favorites_count=int(favorites_count),
        playlists_count=int(playlists_count),
        top_tracks=[
            HistoryItemOut(
                track=serialized[r.track_id],
                play_count=r.play_count,
                last_position_seconds=r.last_position_seconds,
                last_played_at=r.last_played_at,
            )
            for r in top_rows
        ],
    )