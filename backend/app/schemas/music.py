from pydantic import BaseModel, ConfigDict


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


class ScanResultOut(BaseModel):
    created: int
    updated: int
    skipped: int
    total_active: int