from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class TrackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    artist: str
    album: str
    genre: str
    duration_seconds: int
    accent_color: str
    cover_url: str
    stream_url: str
    is_favorite: bool = False
    last_position_seconds: int = 0


class ScanResultOut(BaseModel):
    created: int
    updated: int
    skipped: int
    total_active: int


class FavoriteToggleOut(BaseModel):
    track_id: int
    is_favorite: bool


class HistoryRecordIn(BaseModel):
    position_seconds: int = Field(default=0, ge=0)
    counted_play: bool = True  # False cuando solo guardas progreso periódico sin sumar +1


class HistoryItemOut(BaseModel):
    track: TrackOut
    play_count: int
    last_position_seconds: int
    last_played_at: datetime


class StatsSummaryOut(BaseModel):
    total_plays: int
    unique_tracks_played: int
    estimated_minutes_listened: int
    favorites_count: int
    playlists_count: int
    top_tracks: list[HistoryItemOut]


class PlaylistCreateIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=240)


class PlaylistUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    description: str | None = Field(default=None, max_length=240)


class PlaylistTrackAddIn(BaseModel):
    track_id: int


class PlaylistReorderIn(BaseModel):
    track_ids: list[int]


class PlaylistSummaryOut(BaseModel):
    id: int
    name: str
    description: str
    track_count: int
    cover_previews: list[str]
    created_at: datetime


class PlaylistDetailOut(BaseModel):
    id: int
    name: str
    description: str
    tracks: list[TrackOut]
    created_at: datetime