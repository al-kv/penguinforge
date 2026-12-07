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


def test_exercises_requires_auth(client):
    resp = client.get('/api/exercises')
    assert resp.status_code == 401


def test_exercises_returns_paginated(client):
    token = _register_and_token(client)
    resp = client.get('/api/exercises', headers={
        'Authorization': f'Bearer {token}'
    })
    assert resp.status_code == 200
    data = resp.json
    assert 'items' in data
    assert 'total' in data
    assert 'page' in data
    assert isinstance(data['items'], list)


def test_exercise_categories(client):
    token = _register_and_token(client)
    resp = client.get('/api/exercises/categories', headers={
        'Authorization': f'Bearer {token}'
    })
    assert resp.status_code == 200
    assert isinstance(resp.json, list)
