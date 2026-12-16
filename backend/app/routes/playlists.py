from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.database.base import get_db
from app.models.music import Playlist, PlaylistTrack, Track, User
from app.routes.tracks import serialize_tracks_for_user
from app.schemas.music import (
    PlaylistCreateIn,
    PlaylistDetailOut,
    PlaylistReorderIn,
    PlaylistSummaryOut,
    PlaylistTrackAddIn,
    PlaylistUpdateIn,
)


router = APIRouter(prefix="/api/playlists", tags=["Playlists"])


def _get_user_playlist(db: Session, playlist_id: int, user: User) -> Playlist:
    playlist = db.scalar(
        select(Playlist)
        .options(joinedload(Playlist.items).joinedload(PlaylistTrack.track))
        .where(Playlist.id == playlist_id, Playlist.user_id == user.id)
    )
    if not playlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist no encontrada.")
    return playlist


def _to_playlist_summary(playlist: Playlist) -> PlaylistSummaryOut:
    active_tracks = [item.track for item in playlist.items if item.track.is_active]
    previews: list[str] = []
    for track in active_tracks:
        if track.cover_filename:
            url = f"/covers/{track.cover_filename}"
            if url not in previews:
                previews.append(url)
        if len(previews) == 4:
            break

    return PlaylistSummaryOut(
        id=playlist.id,
        name=playlist.name,
        description=playlist.description,
        track_count=len(active_tracks),
        cover_previews=previews,
        created_at=playlist.created_at,
    )


@router.get("", response_model=list[PlaylistSummaryOut])
def list_playlists(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlists = list(
        db.scalars(
            select(Playlist)
            .options(joinedload(Playlist.items).joinedload(PlaylistTrack.track))
            .where(Playlist.user_id == current_user.id)
            .order_by(Playlist.name.asc())
        )
        .unique()
        .all()
    )
    return [_to_playlist_summary(p) for p in playlists]


@router.post("", response_model=PlaylistSummaryOut, status_code=status.HTTP_201_CREATED)
def create_playlist(
    payload: PlaylistCreateIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = Playlist(
        user_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description.strip(),
    )
    db.add(playlist)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya tienes una playlist con ese nombre.",
        ) from exc

    db.refresh(playlist)
    return PlaylistSummaryOut(
        id=playlist.id,
        name=playlist.name,
        description=playlist.description,
        track_count=0,
        cover_previews=[],
        created_at=playlist.created_at,
    )


@router.get("/{playlist_id}", response_model=PlaylistDetailOut)
def get_playlist_detail(
    playlist_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = _get_user_playlist(db, playlist_id, current_user)
    active_tracks = [item.track for item in playlist.items if item.track.is_active]
    return PlaylistDetailOut(
        id=playlist.id,
        name=playlist.name,
        description=playlist.description,
        tracks=serialize_tracks_for_user(db, active_tracks, current_user),
        created_at=playlist.created_at,
    )


@router.patch("/{playlist_id}", response_model=PlaylistSummaryOut)
def update_playlist(
    playlist_id: int,
    payload: PlaylistUpdateIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = _get_user_playlist(db, playlist_id, current_user)
    if payload.name is not None:
        playlist.name = payload.name.strip()
    if payload.description is not None:
        playlist.description = payload.description.strip()

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya tienes otra playlist con ese nombre.",
        ) from exc

    db.refresh(playlist)
    return _to_playlist_summary(playlist)


@router.delete("/{playlist_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_playlist(
    playlist_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = _get_user_playlist(db, playlist_id, current_user)
    db.delete(playlist)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{playlist_id}/tracks", response_model=PlaylistDetailOut, status_code=status.HTTP_201_CREATED)
def add_track_to_playlist(
    playlist_id: int,
    payload: PlaylistTrackAddIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = _get_user_playlist(db, playlist_id, current_user)
    track = db.scalar(select(Track).where(Track.id == payload.track_id, Track.is_active.is_(True)))
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Canción no encontrada.")

    exists = any(item.track_id == track.id for item in playlist.items)
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La canción ya está en esta playlist.",
        )

    max_pos = db.scalar(
        select(func.max(PlaylistTrack.position)).where(PlaylistTrack.playlist_id == playlist.id)
    )
    next_pos = 0 if max_pos is None else max_pos + 1

    db.add(PlaylistTrack(playlist_id=playlist.id, track_id=track.id, position=next_pos))
    db.commit()
    return get_playlist_detail(playlist_id, db, current_user)


@router.delete("/{playlist_id}/tracks/{track_id}", response_model=PlaylistDetailOut)
def remove_track_from_playlist(
    playlist_id: int,
    track_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = _get_user_playlist(db, playlist_id, current_user)
    target = next((item for item in playlist.items if item.track_id == track_id), None)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Esa canción no está en la playlist.",
        )

    db.delete(target)
    db.flush()

    remaining = [item for item in playlist.items if item.track_id != track_id]
    for idx, item in enumerate(remaining):
        item.position = idx

    db.commit()
    return get_playlist_detail(playlist_id, db, current_user)


@router.put("/{playlist_id}/reorder", response_model=PlaylistDetailOut)
def reorder_playlist(
    playlist_id: int,
    payload: PlaylistReorderIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    playlist = _get_user_playlist(db, playlist_id, current_user)
    items_by_track = {item.track_id: item for item in playlist.items}

    if set(payload.track_ids) != set(items_by_track.keys()) or len(payload.track_ids) != len(items_by_track):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La lista de canciones no coincide exactamente con la playlist.",
        )

    for idx, tid in enumerate(payload.track_ids):
        items_by_track[tid].position = idx

    db.commit()
    return get_playlist_detail(playlist_id, db, current_user)