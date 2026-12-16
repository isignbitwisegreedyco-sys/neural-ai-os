"""Read-only adapter for Hopin Jobs' documented public agent resources.

Hopin states it has no public API/webhook. This adapter reads only the public
CC-BY-4.0 aggregate India fresher-hiring report; it does not access app accounts,
WhatsApp, private listings, or application actions.
"""
from __future__ import annotations

import json
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict

REPORT_URL = "https://hopinjobs.com/reports/fresher-hiring-india.json"
DOCS_URL = "https://hopinjobs.com/docs"
AGENTS_URL = "https://hopinjobs.com/agents.md"
USER_AGENT = "NeuralAIOS/1.0 (+read-only public market intelligence)"


class HopinSourceError(RuntimeError):
    """Raised when the public Hopin report cannot be fetched or validated."""


def fetch_market_report(timeout: int = 12) -> Dict[str, Any]:
    """Fetch and validate Hopin's public aggregate report."""
    request = urllib.request.Request(
        REPORT_URL,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            if response.status != 200:
                raise HopinSourceError(f"Hopin report returned HTTP {response.status}.")
            payload = json.loads(response.read().decode("utf-8"))
    except HopinSourceError:
        raise
    except Exception as exc:
        raise HopinSourceError(f"Could not retrieve Hopin's public report: {exc}") from exc

    if not isinstance(payload, dict) or not payload.get("updatedAt"):
        raise HopinSourceError("Hopin report is missing its updatedAt timestamp.")
    if payload.get("license") != "CC-BY-4.0":
        raise HopinSourceError("Unexpected license metadata; refusing to reuse the report.")

    totals = payload.get("totals") or {}
    required_totals = ("liveListings", "newLast7Days", "internshipSharePct",
                       "remoteSharePct", "medianPostingAgeDays")
    missing = [key for key in required_totals if key not in totals]
    if missing:
        raise HopinSourceError(f"Hopin report is missing metrics: {', '.join(missing)}")

    return {
        "source": "Hopin Jobs public hiring report",
        "source_url": REPORT_URL,
        "documentation_url": DOCS_URL,
        "agent_guidance_url": AGENTS_URL,
        "license": "CC-BY-4.0",
        "updated_at": payload["updatedAt"],
        "scope": payload.get("scope", {"country": "India"}),
        "totals": {key: totals[key] for key in required_totals},
        "top_cities": payload.get("topCities", []),
        "top_roles": payload.get("topRoles", []),
        "top_companies": payload.get("topCompanies", []),
        "methodology": payload.get("methodology", ""),
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "limitations": [
            "Aggregate market statistics only; this is not an individual job feed.",
            "India fresher/entry-level market scope; not a source for Dubai/UAE experienced roles.",
            "No public Hopin API, webhook, or authorized programmatic application endpoint.",
        ],
    }
