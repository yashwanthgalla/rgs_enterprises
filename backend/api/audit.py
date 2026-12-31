"""Fail-safe audit logging for user changes (never stores secrets)."""
from django.utils import timezone
from .models import ActivityLog

SENSITIVE_KEYS = {
    'password',
    'password_hash',
    'newpassword',
    'currentpassword',
    'adminpassword',
    'cctvpassword',
    'cctv_password',
    'token',
    'otp',
    'secret',
    'fernet_key',
    'api_key',
    'smtp_key',
}


def sanitize_details(details):
    if not isinstance(details, dict):
        return {}
    cleaned = {}
    for key, value in details.items():
        key_str = str(key)
        if any(s in key_str.lower() for s in SENSITIVE_KEYS):
            continue
        if isinstance(value, (str, int, float, bool)) or value is None:
            cleaned[key_str] = value
        elif isinstance(value, (list, dict)):
            cleaned[key_str] = str(value)[:200]
        else:
            cleaned[key_str] = str(value)[:200]
    return cleaned


def record_activity(
    user,
    action: str,
    entity_type: str,
    summary: str,
    entity_id=None,
    entity_label: str = '',
    details=None,
):
    """Persist an activity log entry without breaking the caller on failure."""
    try:
        actor_id = getattr(user, 'pk', None) if user and getattr(user, 'is_authenticated', False) else None
        actor_username = str(getattr(user, 'username', '') or '')[:150]
        actor_name = str(getattr(user, 'full_name', '') or actor_username)[:200]
        actor_role = str(getattr(user, 'role', '') or '')[:50].upper()

        ActivityLog.objects.create(
            actor_id=actor_id,
            actor_username=actor_username,
            actor_name=actor_name,
            actor_role=actor_role,
            action=str(action).upper()[:40],
            entity_type=str(entity_type).lower()[:60],
            entity_id=str(entity_id)[:100] if entity_id is not None else None,
            entity_label=str(entity_label or '')[:255] or None,
            summary=str(summary),
            details=sanitize_details(details),
            created_at=timezone.now(),
        )
    except Exception:
        # Never let audit logging break the primary user action.
        return None
