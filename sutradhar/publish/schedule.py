"""The daily publish slot: each film goes public at control.publish_slot (18:30) in
control.timezone (Asia/Kolkata), one film per day, on the first free day at least
publish.lead_minutes from now (time to cancel a scheduled upload in YouTube Studio)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

FIXED = {"Asia/Kolkata": timezone(timedelta(hours=5, minutes=30), "IST")}


def zone(name: str):
    """The time zone; Windows has no zone database without the tzdata package, so the channel's
    own zone has a fixed fallback (India has no daylight saving)."""
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        if name in FIXED:
            return FIXED[name]
        raise


def iso(dt: datetime) -> str:
    return dt.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(UTC)


def slot_on(day: str, slot: str, tz: str) -> str:
    """The slot of one day (YYYY-MM-DD in the channel's zone), as UTC, RFC 3339."""
    d = datetime.strptime(day, "%Y-%m-%d")
    hh, mm = (int(x) for x in slot.split(":"))
    return iso(datetime(d.year, d.month, d.day, hh, mm, tzinfo=zone(tz)))


def is_free(at: str, tz: str, taken: list[str], lead_minutes: int, now: datetime | None = None) -> bool:
    """No other film that day, and at least lead_minutes away."""
    z, t = zone(tz), parse(at)
    return t - (now or datetime.now(UTC)) >= timedelta(minutes=lead_minutes) and t.astimezone(z).date() not in {
        parse(x).astimezone(z).date() for x in taken if x
    }


def next_slot(slot: str, tz: str, taken: list[str], lead_minutes: int, now: datetime | None = None) -> str:
    """The first day's slot (UTC, RFC 3339) that is free and at least lead_minutes away."""
    z = zone(tz)
    now = (now or datetime.now(UTC)).astimezone(z)
    hh, mm = (int(x) for x in slot.split(":"))
    days = {parse(t).astimezone(z).date() for t in taken if t}
    day = now.date()
    for _ in range(400):
        cand = datetime(day.year, day.month, day.day, hh, mm, tzinfo=z)
        if cand - now >= timedelta(minutes=lead_minutes) and cand.date() not in days:
            return iso(cand)
        day += timedelta(days=1)
    raise RuntimeError("no free publish slot in the next 400 days")
