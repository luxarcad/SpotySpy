import argparse
import json
import re
import shutil
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path

# Permite ejecutar este archivo directamente desde la carpeta backend.
if __package__ in {None, ""}:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from fastapi import HTTPException, UploadFile, status
from mutagen import File as MutagenFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.base import SessionLocal
from app.models.music import Track


ALLOWED_AUDIO_EXTENSIONS = {".mp3", ".flac", ".ogg", ".m4a", ".wav"}
ALLOWED_COVER_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_AUDIO_BYTES = 50 * 1024 * 1024   # 50 MB
MAX_COVER_BYTES = 10 * 1024 * 1024   # 10 MB

MIME_TO_EXT = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
}


@dataclass
class ExtractedMetadata:
    title: str
    artist: str
    album: str
    genre: str
    duration_seconds: int
    cover_filename: str


def _normalize_slug(text: str) -> str:
    """Quita acentos y normaliza caracteres para emparejar archivos y portadas."""
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"[^a-zA-Z0-9._-]+", "_", ascii_only).strip("_").lower()


def _safe_filename(original_name: str, allowed_exts: set[str], fallback_stem: str) -> str:
    suffix = Path(original_name or "").suffix.lower()
    if suffix not in allowed_exts:
        allowed = ", ".join(sorted(allowed_exts))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Extensión '{suffix or 'sin extensión'}' no permitida. Usa: {allowed}",
        )
    stem = _normalize_slug(Path(original_name).stem) or fallback_stem
    return f"{stem}{suffix}"


def _unique_destination(directory: Path, filename: str) -> Path:
    candidate = directory / filename
    if not candidate.exists():
        return candidate

    stem = candidate.stem
    suffix = candidate.suffix
    counter = 1
    while True:
        alt = directory / f"{stem}_{counter}{suffix}"
        if not alt.exists():
            return alt
        counter += 1


def _first_tag(tags, key: str) -> str:
    if not tags or key not in tags:
        return ""
    value = tags.get(key)
    if isinstance(value, (list, tuple)):
        return str(value[0]).strip() if value else ""
    return str(value).strip()


def _humanize_stem(stem: str) -> str:
    cleaned = re.sub(r"[_-]+", " ", stem).strip()
    return cleaned.title() if cleaned else "Sin título"


def _find_matching_cover(audio_stem: str) -> str:
    """Busca en media/covers una imagen que coincida con el nombre del audio."""
    if not settings.covers_dir.exists():
        return ""

    target = _normalize_slug(audio_stem)
    for cover_path in settings.covers_dir.iterdir():
        if cover_path.is_file() and cover_path.suffix.lower() in ALLOWED_COVER_EXTENSIONS:
            if _normalize_slug(cover_path.stem) == target:
                return cover_path.name
    return ""


def _extract_embedded_cover(audio_path: Path) -> str:
    """Extrae carátula embebida del audio y la guarda en media/covers si no existe."""
    raw = MutagenFile(audio_path)
    if raw is None:
        return ""

    image_bytes: bytes | None = None
    ext = ".jpg"

    # MP3 / ID3 (frames APIC)
    if raw.tags and hasattr(raw.tags, "values"):
        for frame in raw.tags.values():
            if hasattr(frame, "data") and hasattr(frame, "mime") and str(frame.mime).startswith("image/"):
                image_bytes = bytes(frame.data)
                ext = MIME_TO_EXT.get(str(frame.mime).lower(), ".jpg")
                break

    # FLAC
    if image_bytes is None and getattr(raw, "pictures", None):
        pic = raw.pictures[0]
        image_bytes = bytes(pic.data)
        ext = MIME_TO_EXT.get(str(pic.mime).lower(), ".jpg")

    # M4A / MP4
    if image_bytes is None and raw.tags and "covr" in raw.tags:
        covers = raw.tags["covr"]
        if covers:
            image_bytes = bytes(covers[0])
            ext = ".png" if image_bytes.startswith(b"\x89PNG") else ".jpg"

    if not image_bytes:
        return ""

    settings.covers_dir.mkdir(parents=True, exist_ok=True)
    cover_name = f"{_normalize_slug(audio_path.stem)}_embedded{ext}"
    cover_dest = settings.covers_dir / cover_name
    if not cover_dest.exists():
        cover_dest.write_bytes(image_bytes)
    return cover_name


def extract_audio_metadata(
    audio_path: Path,
    *,
    default_artist: str = "Desconocido",
    explicit_cover: str = "",
) -> ExtractedMetadata:
    easy = MutagenFile(audio_path, easy=True)
    if easy is None or getattr(easy, "info", None) is None:
        raise ValueError(f"No se pudo leer el archivo de audio: {audio_path.name}")

    duration_seconds = max(0, int(round(getattr(easy.info, "length", 0) or 0)))
    tags = easy.tags

    title = _first_tag(tags, "title") or _humanize_stem(audio_path.stem)
    artist = _first_tag(tags, "artist") or default_artist
    album = _first_tag(tags, "album")
    genre = _first_tag(tags, "genre")

    cover_filename = (
        explicit_cover
        or _find_matching_cover(audio_path.stem)
        or _extract_embedded_cover(audio_path)
    )

    return ExtractedMetadata(
        title=title[:180],
        artist=artist[:120],
        album=album[:180],
        genre=genre[:60],
        duration_seconds=duration_seconds,
        cover_filename=cover_filename[:255],
    )


def upsert_track_from_file(
    db: Session,
    audio_path: Path,
    *,
    default_artist: str = "Desconocido",
    overrides: dict[str, str] | None = None,
) -> tuple[Track, bool]:
    """Inserta o actualiza un Track a partir de un archivo físico en media/music."""
    overrides = overrides or {}
    meta = extract_audio_metadata(
        audio_path,
        default_artist=default_artist,
        explicit_cover=overrides.get("cover_filename", ""),
    )

    title = (overrides.get("title") or meta.title).strip()[:180]
    artist = (overrides.get("artist") or meta.artist).strip()[:120]
    album = (overrides.get("album") if overrides.get("album") is not None else meta.album).strip()[:180]
    genre = (overrides.get("genre") if overrides.get("genre") is not None else meta.genre).strip()[:60]
    cover_filename = (overrides.get("cover_filename") or meta.cover_filename).strip()[:255]
    accent_color = (overrides.get("accent_color") or "#7f5cff").strip()[:7]

    existing = db.scalar(select(Track).where(Track.audio_filename == audio_path.name))
    if existing:
        existing.title = title
        existing.artist = artist
        existing.album = album
        existing.genre = genre
        existing.duration_seconds = meta.duration_seconds
        if cover_filename:
            existing.cover_filename = cover_filename
        if overrides.get("accent_color"):
            existing.accent_color = accent_color
        existing.is_active = True
        db.commit()
        db.refresh(existing)
        return existing, False

    track = Track(
        title=title,
        artist=artist,
        album=album,
        genre=genre,
        duration_seconds=meta.duration_seconds,
        audio_filename=audio_path.name,
        cover_filename=cover_filename,
        accent_color=accent_color,
        is_active=True,
    )
    db.add(track)
    db.commit()
    db.refresh(track)
    return track, True


def sync_music_directory(db: Session, *, default_artist: str = "Desconocido") -> dict[str, int]:
    """Escanea media/music y sincroniza todos los archivos válidos con PostgreSQL."""
    settings.music_dir.mkdir(parents=True, exist_ok=True)
    settings.covers_dir.mkdir(parents=True, exist_ok=True)

    created = 0
    updated = 0
    skipped = 0

    for entry in sorted(settings.music_dir.iterdir()):
        if not entry.is_file() or entry.suffix.lower() not in ALLOWED_AUDIO_EXTENSIONS:
            continue
        try:
            _, was_created = upsert_track_from_file(db, entry, default_artist=default_artist)
            if was_created:
                created += 1
            else:
                updated += 1
        except Exception:
            db.rollback()
            skipped += 1

    total_active = db.scalar(select(func.count(Track.id)).where(Track.is_active.is_(True))) or 0
    return {
        "created": created,
        "updated": updated,
        "skipped": skipped,
        "total_active": int(total_active),
    }


def _save_upload_file(upload: UploadFile, destination: Path, max_bytes: int) -> None:
    total = 0
    with destination.open("wb") as buffer:
        while chunk := upload.file.read(1024 * 64):
            total += len(chunk)
            if total > max_bytes:
                buffer.close()
                destination.unlink(missing_ok=True)
                limit_mb = max_bytes // (1024 * 1024)
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"El archivo supera el límite de {limit_mb} MB.",
                )
            buffer.write(chunk)


def save_uploaded_track(
    db: Session,
    *,
    audio_file: UploadFile,
    cover_file: UploadFile | None = None,
    title: str | None = None,
    artist: str | None = None,
    album: str | None = None,
    genre: str | None = None,
    accent_color: str | None = None,
) -> Track:
    settings.music_dir.mkdir(parents=True, exist_ok=True)
    settings.covers_dir.mkdir(parents=True, exist_ok=True)

    audio_name = _safe_filename(audio_file.filename or "", ALLOWED_AUDIO_EXTENSIONS, "track")
    audio_dest = _unique_destination(settings.music_dir, audio_name)
    cover_dest: Path | None = None

    try:
        _save_upload_file(audio_file, audio_dest, MAX_AUDIO_BYTES)

        cover_filename = ""
        if cover_file and cover_file.filename:
            cover_name = _safe_filename(cover_file.filename, ALLOWED_COVER_EXTENSIONS, audio_dest.stem)
            cover_dest = _unique_destination(settings.covers_dir, cover_name)
            _save_upload_file(cover_file, cover_dest, MAX_COVER_BYTES)
            cover_filename = cover_dest.name

        overrides: dict[str, str] = {}
        if title:
            overrides["title"] = title
        if artist:
            overrides["artist"] = artist
        if album is not None:
            overrides["album"] = album
        if genre is not None:
            overrides["genre"] = genre
        if cover_filename:
            overrides["cover_filename"] = cover_filename
        if accent_color:
            overrides["accent_color"] = accent_color

        track, _ = upsert_track_from_file(db, audio_dest, overrides=overrides)
        return track
    except HTTPException:
        audio_dest.unlink(missing_ok=True)
        if cover_dest:
            cover_dest.unlink(missing_ok=True)
        raise
    except Exception as exc:
        db.rollback()
        audio_dest.unlink(missing_ok=True)
        if cover_dest:
            cover_dest.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Archivo de audio inválido o dañado: {exc}",
        ) from exc


def main() -> None:
    parser = argparse.ArgumentParser(description="Sincroniza backend/media/music con la biblioteca.")
    parser.add_argument(
        "--artist",
        "--default-artist",
        dest="default_artist",
        default="Desconocido",
        help="Artista usado cuando el archivo no incluye metadatos de artista.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        result = sync_music_directory(db, default_artist=args.default_artist)
        print(json.dumps(result, ensure_ascii=False))
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
