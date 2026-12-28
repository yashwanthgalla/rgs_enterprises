"""Use the same API whether started via config.wsgi or rgs_backend.wsgi."""
import os

if os.environ.get('DJANGO_SETTINGS_MODULE') == 'config.settings':
    from rgs_backend.settings import *
