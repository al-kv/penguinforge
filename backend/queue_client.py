"""RQ клиент — общая точка подключения к очереди sandbox.

Redis db=3 — отдельно от cache (0), limiter (1), token_blacklist (2).
Это чтобы задачи не смешивались с другими данными.
"""
import os

import redis as redis_lib
from rq import Queue

QUEUE_NAME = "sandbox"

# db=3 — специально, чтобы не пересекаться с cache/limiter/blacklist
_redis_conn = redis_lib.Redis(
    host=os.environ.get("SANDBOX_QUEUE_REDIS_HOST", "redis"),
    port=int(os.environ.get("SANDBOX_QUEUE_REDIS_PORT", "6379")),
    db=3,
    decode_responses=False,  # RQ работает с bytes
)

sandbox_queue = Queue(QUEUE_NAME, connection=_redis_conn)


def get_queue():
    return sandbox_queue


def get_redis():
    return _redis_conn
