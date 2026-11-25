"""Entrypoint RQ worker.

Запускается как отдельный процесс/контейнер.
Слушает очередь "sandbox" из Redis db=3.

Деплой: см. k8s/base/worker.yaml
Локально: cd backend && python worker.py
"""

# ВАЖНО: monkey.patch_all() ДО любых импортов, иначе gevent выдаёт warnings
# и может вести себя нестабильно.
from gevent import monkey
monkey.patch_all()

import logging
import os
import sys

from redis import Redis
from rq import Queue, Worker

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("rq-worker")


def main() -> None:
    redis_host = os.environ.get("SANDBOX_QUEUE_REDIS_HOST", "redis")
    redis_port = int(os.environ.get("SANDBOX_QUEUE_REDIS_PORT", "6379"))
    queue_name = "sandbox"
    db = 3

    conn = Redis(host=redis_host, port=redis_port, db=db)
    queues = [Queue(queue_name, connection=conn)]

    logger.info("RQ worker starting: redis=%s:%s db=%s queues=%s",
                redis_host, redis_port, db, [q.name for q in queues])

    worker = Worker(queues, connection=conn)
    worker.work(with_scheduler=True)  # with_scheduler — для отложенных задач


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        logger.info("worker stopped by user")
        sys.exit(0)
