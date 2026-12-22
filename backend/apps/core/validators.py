"""Strict server-side file upload validation (extension, MIME, magic bytes, size)."""
from pathlib import Path
import re
from typing import Iterable

from django.conf import settings
from django.core.exceptions import ValidationError

MAGIC_SIGNATURES: dict[str, tuple[bytes, ...]] = {
    "pdf": (b"%PDF-",),
    "png": (b"\x89PNG\r\n\x1a\n",),
    "jpg": (b"\xff\xd8\xff",),
    "jpeg": (b"\xff\xd8\xff",),
    "webp": (b"RIFF",),
    "zip": (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"),
    "docx": (b"PK\x03\x04",),
    "doc": (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",),
}

ALLOWED_MIME_BY_EXTENSION: dict[str, set[str]] = {
    "pdf": {"application/pdf"},
    "doc": {"application/msword"},
    "docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
    },
    "txt": {"text/plain"},
    "md": {"text/markdown", "text/plain"},
    "csv": {"text/csv", "application/csv", "text/plain"},
    "zip": {"application/zip", "application/x-zip-compressed"},
    "png": {"image/png"},
    "jpg": {"image/jpeg"},
    "jpeg": {"image/jpeg"},
    "webp": {"image/webp"},
}

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str) -> str:
    """Strip path traversal characters and normalize unsafe filename bytes."""
    base_name = Path(filename).name
    cleaned = SAFE_FILENAME_RE.sub("_", base_name).strip("._")
    if not cleaned:
        raise ValidationError("Invalid filename.")
    return cleaned[:150]


def validate_uploaded_file(
    uploaded_file,
    *,
    allowed_extensions: Iterable[str],
    max_size_bytes: int,
    label: str = "file",
) -> None:
    """Validate uploaded file extension, size, declared MIME type, and magic header."""
    if uploaded_file is None:
        return

    allowed = {ext.lower().lstrip(".") for ext in allowed_extensions}
    safe_name = sanitize_filename(uploaded_file.name)
    ext = Path(safe_name).suffix.lower().lstrip(".")

    if not ext or ext not in allowed:
        allowed_list = ", ".join(sorted(allowed))
        raise ValidationError(
            f"Unsupported {label} type '.{ext or 'none'}'. Allowed types: {allowed_list}."
        )

    if uploaded_file.size is None or uploaded_file.size <= 0:
        raise ValidationError(f"Uploaded {label} cannot be empty.")

    if uploaded_file.size > max_size_bytes:
        max_mb = max_size_bytes / (1024 * 1024)
        raise ValidationError(f"Uploaded {label} exceeds the {max_mb:.1f} MB size limit.")

    content_type = getattr(uploaded_file, "content_type", "") or ""
    allowed_mimes = ALLOWED_MIME_BY_EXTENSION.get(ext)
    if content_type and allowed_mimes and content_type.lower() not in allowed_mimes:
        raise ValidationError(
            f"MIME type '{content_type}' does not match extension '.{ext}'."
        )

    # Sniff magic bytes without losing stream position
    expected_signatures = MAGIC_SIGNATURES.get(ext)
    if expected_signatures:
        pos = uploaded_file.tell() if hasattr(uploaded_file, "tell") else 0
        header = uploaded_file.read(16)
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(pos)
        if not any(header.startswith(sig) for sig in expected_signatures):
            raise ValidationError(
                f"File contents do not match the expected signature for '.{ext}'."
            )
        if ext == "webp" and header[8:12] != b"WEBP":
            raise ValidationError("File contents are not a valid WEBP image.")


def validate_document_upload(uploaded_file) -> None:
    validate_uploaded_file(
        uploaded_file,
        allowed_extensions=settings.ALLOWED_DOCUMENT_EXTENSIONS,
        max_size_bytes=settings.MAX_UPLOAD_SIZE_BYTES,
        label="document",
    )


def validate_avatar_upload(uploaded_file) -> None:
    validate_uploaded_file(
        uploaded_file,
        allowed_extensions=settings.ALLOWED_IMAGE_EXTENSIONS,
        max_size_bytes=settings.MAX_AVATAR_SIZE_BYTES,
        label="image",
    )
