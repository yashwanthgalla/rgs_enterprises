from django.urls import resolve
from api import views
from api.crypto import encrypt_password, decrypt_password


def test_api_urls_resolve_cctv_reveal_aliases():
    assert resolve('/hubs/1/cctv/reveal/', urlconf='api.urls').func is views.reveal_cctv_password_view
    assert resolve('/hubs/1/cctv/reveal', urlconf='api.urls').func is views.reveal_cctv_password_view
    assert resolve('/hubs/1/reveal-cctv-password/', urlconf='api.urls').func is views.reveal_cctv_password_view
    assert resolve('/godowns/1/cctv/reveal/', urlconf='api.urls').func is views.reveal_cctv_password_view
    assert resolve('/godowns/1/cctv/reveal', urlconf='api.urls').func is views.reveal_cctv_password_view


def test_api_crypto_roundtrip_and_masked_sentinel():
    raw = 'HubCctv@2026'
    encrypted = encrypt_password(raw)
    assert encrypted.startswith('enc:')
    assert encrypted != raw
    assert decrypt_password(encrypted) == raw
    assert encrypt_password('') == ''
