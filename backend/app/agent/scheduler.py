"""APScheduler background job manager (every 6 hours incremental, daily full sync)."""

import logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.agent.collector import run_source_sync
from app.config import get_settings

logger = logging.getLogger("pakistan_property_ai.scheduler")
scheduler = AsyncIOScheduler()


async def _incremental_job():
    logger.info("Running scheduled 6-hour incremental property sync")
    await run_source_sync(job_type="incremental")


async def _full_sync_job():
    logger.info("Running scheduled 24-hour full property sync")
    await run_source_sync(job_type="full_sync")


def start_scheduler() -> None:
    settings = get_settings()
    if not settings.ENABLE_BACKGROUND_SCHEDULER:
        return
    if scheduler.running:
        return

    scheduler.add_job(
        _incremental_job,
        "interval",
        hours=settings.INCREMENTAL_SYNC_HOURS,
        id="incremental_property_sync",
        replace_existing=True,
    )
    scheduler.add_job(
        _full_sync_job,
        "interval",
        hours=settings.FULL_SYNC_HOURS,
        id="full_property_sync",
        replace_existing=True,
    )
    scheduler.start()
    logger.info(
        "Background sync scheduler started (incremental=%sh, full=%sh)",
        settings.INCREMENTAL_SYNC_HOURS,
        settings.FULL_SYNC_HOURS,
    )


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
