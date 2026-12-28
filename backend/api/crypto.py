import base64
import hashlib
from cryptography.fernet import Fernet
from django.conf import settings

def _get_key_bytes() -> bytes:
    key_str = getattr(settings, 'LEGACY_CCTV_SECRET', None) or settings.SECRET_KEY
    return hashlib.sha256(key_str.encode('utf-8')).digest()


def encrypt_password(plain_text: str) -> str:
    if not plain_text:
        return ""
    return "enc:v2:" + Fernet(settings.FERNET_KEY).encrypt(plain_text.encode()).decode()


def decrypt_password(cipher_text: str) -> str:
    """
    Decrypts an encrypted password string prefixed with 'enc:'
    """
    if not cipher_text:
        return ""
    if cipher_text.startswith("enc:v2:"):
        return Fernet(settings.FERNET_KEY).decrypt(cipher_text[7:].encode()).decode()
    # Read legacy records during migration. Only v2 is written.
    if not cipher_text.startswith("enc:"):
        return cipher_text
    
    try:
        raw = base64.b64decode(cipher_text[4:])
        if len(raw) < 16:
            return ""
        iv = raw[:16]
        cipher_bytes = raw[16:]
        key_bytes = _get_key_bytes()
        
        keystream = b''
        counter = 0
        while len(keystream) < len(cipher_bytes):
            h = hashlib.sha256(key_bytes + iv + counter.to_bytes(4, 'big')).digest()
            keystream += h
            counter += 1
            
        plain_bytes = bytes([b ^ k for b, k in zip(cipher_bytes, keystream)])
        return plain_bytes.decode('utf-8', errors='ignore')
    except Exception:
        return ""
