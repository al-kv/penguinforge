import uuid


def _register_and_token(client):
    email = f"user_{uuid.uuid4().hex[:8]}@test.local"
    reg = client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    return reg.json['access_token']


def test_commands_requires_auth(client):
    resp = client.get('/api/commands')
    assert resp.status_code == 401


def test_commands_returns_list(client):
    """После введения пагинации /api/commands отдаёт объект {items, total, page}."""
    token = _register_and_token(client)
    resp = client.get('/api/commands', headers={
        'Authorization': f'Bearer {token}'
    })
    assert resp.status_code == 200
    data = resp.json
    assert isinstance(data, dict), f"Ожидался объект, получено: {type(data)}"
    assert 'items' in data, "Нет ключа 'items'"
    assert 'total' in data, "Нет ключа 'total'"
    assert 'page' in data, "Нет ключа 'page'"
    assert 'limit' in data, "Нет ключа 'limit'"
    assert isinstance(data['items'], list), "items должен быть списком"

def test_commands_all_returns_list(client):
    token = _register_and_token(client)
    resp = client.get('/api/commands/all', headers={
        'Authorization': f'Bearer {token}'
    })
    assert resp.status_code == 200
    assert isinstance(resp.json, list)
