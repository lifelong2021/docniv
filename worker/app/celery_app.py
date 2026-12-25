import os
from celery import Celery

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
celery_app = Celery("docnivo", broker=REDIS_URL, backend=REDIS_URL)
celery_app.conf.beat_schedule = {
    "cleanup-expired-files": {
        "task": "app.tasks.cleanup_expired_files",
        "schedule": 300.0,
    },
}
import app.tasks  # noqa: F401
