"""Utility helpers for audit logging and client metadata extraction."""
from .models import AuditLog


def get_client_ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def record_audit_event(
    *,
    action: str,
    request=None,
    actor=None,
    target_user=None,
    metadata: dict | None = None,
) -> AuditLog:
    ip_address = get_client_ip(request) if request is not None else None
    user_agent = (
        (request.META.get("HTTP_USER_AGENT", "") or "")[:300]
        if request is not None
        else ""
    )
    return AuditLog.objects.create(
        actor=actor,
        target_user=target_user,
        action=action,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata=metadata or {},
    )
