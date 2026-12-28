from config.settings.base import *

DEBUG = True

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': ':memory:',
    }
}

# Fast password hashing for tests
PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.MD5PasswordHasher',
]

from cryptography.fernet import Fernet
from secrets import token_urlsafe

SECRET_KEY = token_urlsafe(48)
JWT_SECRET = token_urlsafe(48)
FERNET_KEY = Fernet.generate_key()
JWT_EXPIRATION_MS = 86400000
EXECUTIVE_USER_IDS = set()
ROOT_URLCONF = 'config.test_urls'
MIDDLEWARE = ['api.middleware.private_api_responses', *MIDDLEWARE]
