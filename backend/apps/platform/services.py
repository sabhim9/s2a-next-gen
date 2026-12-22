"""Domain utilities for Phase 2 program catalog & application workflow."""
from datetime import datetime, timezone
import secrets
import string

from apps.platform.models import InternshipApplication

TRACKING_ALPHABET = string.ascii_uppercase + string.digits

# Server-enforced application state machine transitions
ALLOWED_ADMIN_TRANSITIONS: dict[str, set[str]] = {
    InternshipApplication.Status.SUBMITTED: {
        InternshipApplication.Status.UNDER_REVIEW,
        InternshipApplication.Status.APPROVED,
        InternshipApplication.Status.REJECTED,
    },
    InternshipApplication.Status.UNDER_REVIEW: {
        InternshipApplication.Status.APPROVED,
        InternshipApplication.Status.REJECTED,
    },
    InternshipApplication.Status.APPROVED: {
        InternshipApplication.Status.APPROVED,  # Allow mentor reassignment / note update
    },
    InternshipApplication.Status.REJECTED: {
        InternshipApplication.Status.UNDER_REVIEW,  # Allow admin reconsideration
    },
    InternshipApplication.Status.WITHDRAWN: set(),
}

WITHDRAWABLE_STATUSES: set[str] = {
    InternshipApplication.Status.SUBMITTED,
    InternshipApplication.Status.UNDER_REVIEW,
}


def generate_tracking_code(year: int | None = None) -> str:
    """Generate a non-sequential, high-entropy tracking code like S2A-2026-K9F4X2."""
    yr = year or datetime.now(timezone.utc).year
    suffix = "".join(secrets.choice(TRACKING_ALPHABET) for _ in range(6))
    return f"S2A-{yr}-{suffix}"


def can_transition_status(current: str, target: str) -> bool:
    if current == target:
        return current != InternshipApplication.Status.WITHDRAWN
    return target in ALLOWED_ADMIN_TRANSITIONS.get(current, set())


def mask_full_name(full_name: str) -> str:
    """Return privacy-safe initials (e.g., 'Priya Nair' -> 'P. N.') for public tracking."""
    parts = [p.strip() for p in (full_name or "").split() if p.strip()]
    if not parts:
        return "Applicant"
    return " ".join(f"{p[0].upper()}." for p in parts[:3])
