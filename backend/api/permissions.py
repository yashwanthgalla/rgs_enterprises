from django.conf import settings
from rest_framework import permissions


class IsAdminRole(permissions.BasePermission):
    """
    Allows access only to authenticated users with the ADMIN role.
    """
    message = "Access restricted to Administrators only."

    def has_permission(self, request, view):
        return bool(
            request.user and
            getattr(request.user, 'is_authenticated', False) and
            getattr(request.user, 'role', '').upper() == 'ADMIN'
        )


class IsAdminOrManagerRole(permissions.BasePermission):
    """
    Allows access only to authenticated users with ADMIN or MANAGER roles.
    """
    message = "Access restricted to Administrators and Managers."

    def has_permission(self, request, view):
        return bool(
            request.user and
            getattr(request.user, 'is_authenticated', False) and
            getattr(request.user, 'role', '').upper() in ['ADMIN', 'MANAGER']
        )


class IsManagerOrReadOnly(permissions.BasePermission):
    """
    Allows read-only access to all authenticated users (VIEWER, MANAGER, ADMIN),
    but restricts write operations (POST, PUT, PATCH, DELETE) to ADMIN and MANAGER.
    """
    message = "Modifications are restricted to Administrators and Managers."

    def has_permission(self, request, view):
        if not (request.user and getattr(request.user, 'is_authenticated', False)):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return getattr(request.user, 'role', '').upper() in ['ADMIN', 'MANAGER']


class IsAdminOrReadOnly(permissions.BasePermission):
    """Only administrators can change their own workspace settings."""
    message = "Modifications are restricted to Administrators only."

    def has_permission(self, request, view):
        if not (request.user and getattr(request.user, 'is_authenticated', False)):
            return False
        return request.method in permissions.SAFE_METHODS or request.user.role.upper() == 'ADMIN'


SAI_BABU_EMAIL = 'rgsenterprise2026@gmail.com'
SAI_BABU_USERNAMES = {'saibabu', 'sai babu p', 'sai babu'}
YASHWANTH_EMAIL = 'nagayashwanthgalla@gmail.com'
YASHWANTH_USERNAMES = {'yashwanth', 'naga yashwanth galla'}


def is_sai_babu(user) -> bool:
    """Only Sai Babu P can manage and provision user credentials."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if getattr(user, 'role', '').upper() != 'ADMIN':
        return False
    email = (getattr(user, 'email', None) or '').strip().lower()
    username = (getattr(user, 'username', None) or '').strip().lower()
    return email == SAI_BABU_EMAIL or username in SAI_BABU_USERNAMES


def is_yashwanth(user) -> bool:
    """Identify Yashwanth's administrator account."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if getattr(user, 'role', '').upper() != 'ADMIN':
        return False
    email = (getattr(user, 'email', None) or '').strip().lower()
    username = (getattr(user, 'username', None) or '').strip().lower()
    return email == YASHWANTH_EMAIL or username in YASHWANTH_USERNAMES


def is_executive_member(user) -> bool:
    """Invoice and Mailing are restricted to Sai Babu P and Yashwanth (plus configured EXECUTIVE_USER_IDS)."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if getattr(user, 'role', '').upper() != 'ADMIN':
        return False
    if is_sai_babu(user) or is_yashwanth(user):
        return True
    configured_ids = getattr(settings, 'EXECUTIVE_USER_IDS', set())
    return getattr(user, 'pk', None) in configured_ids
