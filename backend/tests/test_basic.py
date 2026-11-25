def test_health(client):
    response = client.get('/api/health')
    assert response.status_code in (200, 503)
    assert 'status' in response.json
    assert response.json['status'] in ('healthy', 'unhealthy')
    assert 'db' in response.json
    assert 'redis' in response.json


def test_ping(client):
    response = client.get('/ping')
    assert response.status_code == 200
    assert response.json['message'] == 'pong'
