"""Compliance & robots.txt guardrails for authorized property collection."""

from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser
import httpx


async def check_robots_allowed(url: str, user_agent: str = "PakistanPropertyAIAgent/1.0") -> bool:
    """Check robots.txt before fetching any permitted public URL. Never bypasses protections."""
    parsed = urlparse(url)
    if parsed.hostname in ("127.0.0.1", "localhost"):
        return True
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    try:
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=False) as client:
            resp = await client.get(robots_url, headers={"User-Agent": user_agent})
            if resp.status_code != 200:
                return True
            rp = RobotFileParser()
            rp.parse(resp.text.splitlines())
            return rp.can_fetch(user_agent, url)
    except Exception:
        return False
