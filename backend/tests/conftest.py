import os
import sys
import pytest
from unittest.mock import MagicMock

TEST_DB_PATH = '/tmp/linux-mastery-test.db'
os.environ['DATABASE_URL'] = f'sqlite:///{TEST_DB_PATH}'
os.environ['JWT_SECRET_KEY'] = 'test-secret-key-for-pytest-at-least-32-bytes-long!!'
os.environ['CACHE_TYPE'] = 'simple'

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import app as flask_app
from extensions import db, limiter
import extensions

# ==== Fake Redis (для token_redis) ====
fake_redis = MagicMock()
fake_redis.exists.return_value = 0
fake_redis.setex.return_value = True
fake_redis.ping.return_value = True

extensions.token_redis = fake_redis
import app as app_module
app_module.token_redis = fake_redis
import routes.auth as auth_module
auth_module.token_redis = fake_redis

# ==== Fake Cache methods ====
# Flask-Caching инициализируется на Redis, но в тестах мы просто отключаем get/set/delete.
# Все модули, которые сделали `from extensions import cache`, видят один и тот же объект,
# поэтому патчим методы на самом объекте.
def _noop_get(*args, **kwargs):
    return None

def _noop_set(*args, **kwargs):
    return None

def _noop_delete(*args, **kwargs):
    return None

extensions.cache.get = _noop_get
extensions.cache.set = _noop_set
extensions.cache.delete = _noop_delete

limiter.enabled = False


@pytest.fixture
def client():
    flask_app.config['TESTING'] = True
    with flask_app.app_context():
        db.drop_all()
        db.create_all()
        yield flask_app.test_client()
        db.session.remove()
        db.drop_all()
