import uuid


def _unique_email():
    return f"user_{uuid.uuid4().hex[:8]}@test.local"


def test_register_success(client):
    """Регистрация нового пользователя возвращает токены."""
    email = _unique_email()
    resp = client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    assert resp.status_code == 201
    data = resp.json
    assert 'access_token' in data
    assert 'refresh_token' in data
    assert data['user']['email'] == email


def test_register_invalid_email(client):
    """Невалидный email не проходит валидацию."""
    resp = client.post('/api/auth/register', json={
        'username': 'someuser',
        'email': 'not-an-email',
        'password': 'Test1234',
        'consent': True,
    })
    assert resp.status_code == 400
    assert 'email' in resp.json['error'].lower() or 'Некорректный' in resp.json['error']


def test_register_weak_password(client):
    """Слабый пароль отклоняется."""
    resp = client.post('/api/auth/register', json={
        'username': 'someuser',
        'email': _unique_email(),
        'password': 'weak',
        'consent': True,
    })
    assert resp.status_code == 400


def test_register_duplicate_email(client):
    """Повторная регистрация с тем же email отклоняется."""
    email = _unique_email()
    client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    resp = client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    assert resp.status_code == 400
    assert 'зарегистрирован' in resp.json['error'].lower()


def test_login_success(client):
    """Успешный логин возвращает токены."""
    email = _unique_email()
    client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    resp = client.post('/api/auth/login', json={
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    assert resp.status_code == 200
    assert 'access_token' in resp.json
    # Ротации нет намеренно: сервер возвращает только access


def test_login_wrong_password(client):
    """Неверный пароль — 401."""
    email = _unique_email()
    client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    resp = client.post('/api/auth/login', json={
        'email': email,
        'password': 'WrongPass1',
        'consent': True,
    })
    assert resp.status_code == 401


def test_me_requires_token(client):
    """Без токена /api/auth/me возвращает 401."""
    resp = client.get('/api/auth/me')
    assert resp.status_code == 401


def test_me_with_token(client):
    """С валидным токеном /api/auth/me возвращает юзера."""
    email = _unique_email()
    reg = client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    token = reg.json['access_token']

    resp = client.get('/api/auth/me', headers={
        'Authorization': f'Bearer {token}'
    })
    assert resp.status_code == 200
    assert resp.json['email'] == email


def test_refresh_returns_access_token(client):
    """Refresh возвращает новый access-токен."""
    email = _unique_email()
    reg = client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    refresh_token = reg.json['refresh_token']

    resp = client.post('/api/auth/refresh', headers={
        'Authorization': f'Bearer {refresh_token}'
    })
    assert resp.status_code == 200
    assert 'access_token' in resp.json
