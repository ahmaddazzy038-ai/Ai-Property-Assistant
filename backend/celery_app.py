"""Celery + Redis worker configuration for production distributed background sync."""

import asyncio
from celery import Celery
from celery.schedules import crontab

from app.agent.collector import run_source_sync
from app.config import get_settings

settings = get_settings()

celery_app = Celery(
    "pakistan_property_ai",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.timezone = "Asia/Karachi"
celery_app.conf.beat_schedule = {
    "incremental-property-sync-every-6h": {
        "task": "celery_app.sync_properties_task",
        "schedule": crontab(minute=0, hour="*/6"),
        "args": ("incremental",),
    },
    "daily-full-property-sync": {
        "task": "celery_app.sync_properties_task",
        "schedule": crontab(minute=0, hour=2),
        "args": ("full_sync",),
    },
}


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def sync_properties_task(self, job_type: str = "incremental", source_slug: str | None = None):
    try:
        return asyncio.run(run_source_sync(source_slug=source_slug, job_type=job_type))
    except Exception as exc:
        raise self.retry(exc=exc)
