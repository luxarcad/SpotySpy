import mimetypes
import re
from collections.abc import Iterator
from pathlib import Path

from fastapi import HTTPException, Request, status
from fastapi.responses import StreamingResponse


RANGE_REGEX = re.compile(r"bytes=(\d*)-(\d*)$")
CHUNK_SIZE = 64 * 1024  # 64 KB


def resolve_safe_file(base_dir: Path, filename: str) -> Path:
    if not filename or Path(filename).name != filename:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archivo inválido.")

    candidate = (base_dir / filename).resolve()
    if not candidate.is_relative_to(base_dir) or not candidate.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archivo no disponible.")
    return candidate


def _iter_file_range(path: Path, start: int, length: int) -> Iterator[bytes]:
    with path.open("rb") as f:
        f.seek(start)
        remaining = length
        while remaining > 0:
            chunk = f.read(min(CHUNK_SIZE, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


def build_audio_stream_response(file_path: Path, request: Request) -> StreamingResponse:
    file_size = file_path.stat().st_size
    range_header = request.headers.get("range", "").strip()

    start = 0
    end = file_size - 1
    http_status = status.HTTP_200_OK

    if range_header:
        match = RANGE_REGEX.fullmatch(range_header)
        if not match:
            raise HTTPException(
                status_code=status.HTTP_416_RANGE_NOT_SATISFIABLE,
                headers={"Content-Range": f"bytes */{file_size}"},
            )

        first_byte, last_byte = match.groups()
        if not first_byte and not last_byte:
            raise HTTPException(
                status_code=status.HTTP_416_RANGE_NOT_SATISFIABLE,
                headers={"Content-Range": f"bytes */{file_size}"},
            )

        if first_byte:
            start = int(first_byte)
            end = int(last_byte) if last_byte else file_size - 1
        else:
            suffix = int(last_byte)
            start = max(file_size - suffix, 0)
            end = file_size - 1

        end = min(end, file_size - 1)
        if start >= file_size or start > end:
            raise HTTPException(
                status_code=status.HTTP_416_RANGE_NOT_SATISFIABLE,
                headers={"Content-Range": f"bytes */{file_size}"},
            )
        http_status = status.HTTP_206_PARTIAL_CONTENT

    content_length = end - start + 1
    media_type = mimetypes.guess_type(file_path.name)[0] or "audio/mpeg"

    headers = {
        "Accept-Ranges": "bytes",
        "Content-Length": str(content_length),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
    }
    if http_status == status.HTTP_206_PARTIAL_CONTENT:
        headers["Content-Range"] = f"bytes {start}-{end}/{file_size}"

    return StreamingResponse(
        _iter_file_range(file_path, start, content_length),
        status_code=http_status,
        media_type=media_type,
        headers=headers,
    )