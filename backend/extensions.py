from flask import request
from flask_sqlalchemy import SQLAlchemy
from flask_caching import Cache
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

import redis as redis_lib   # <-- ДОБАВЛЕНО

db = SQLAlchemy()
cache = Cache()
migrate = Migrate()
jwt = JWTManager()

from werkzeug.middleware.proxy_fix import ProxyFix

def get_real_ip():
    # После применения ProxyFix request.remote_addr содержит IP клиента
    return get_remote_address()
limiter = Limiter(
    key_func=get_real_ip,
    default_limits=["10000 per day", "3000 per hour"],
    storage_uri="redis://redis:6379/1"
)

# Отдельная БД Redis для хранения отозванных JWT (blacklist)
# Используем db=2, чтобы не мешать кэшу (db=0) и лимитам (db=1)
token_redis = redis_lib.Redis(
    host='redis',
    port=6379,
    db=2,
    decode_responses=True
)
