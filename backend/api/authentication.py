import jwt
from django.conf import settings
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework import authentication, exceptions
from .models import AppUser


def session_version(user):
    # A password reset must invalidate previously issued access tokens.
    return salted_hmac('rgs.session', user.password_hash, algorithm='sha256').hexdigest()


class JWTAuthentication(authentication.BaseAuthentication):
    def authenticate_header(self, request):
        return 'Bearer'

    def authenticate(self, request):
        parts = authentication.get_authorization_header(request).split()
        if not parts:
            return None
        if len(parts) != 2 or parts[0].lower() != b'bearer':
            raise exceptions.AuthenticationFailed('Invalid authorization header')
        try:
            payload = jwt.decode(
                parts[1], settings.JWT_SECRET, algorithms=['HS256'],
                options={'require': ['exp', 'iat', 'sub', 'version']},
            )
            if payload.get('scope') != 'access':
                raise exceptions.AuthenticationFailed('Invalid token')
            user = AppUser.objects.get(pk=int(payload['sub']))
            if not constant_time_compare(session_version(user), payload['version']):
                raise exceptions.AuthenticationFailed('Session expired')
        except (jwt.PyJWTError, ValueError, AppUser.DoesNotExist):
            raise exceptions.AuthenticationFailed('Invalid or expired token')
        # A first-login session can only complete its own profile.
        if user.must_change_password and request.resolver_match.url_name not in {
            'me', 'me_slash', 'update_profile', 'update_profile_slash',
            'check_username', 'check_username_slash',
        }:
            raise exceptions.PermissionDenied('Change your password first.')
        return user, parts[1]
