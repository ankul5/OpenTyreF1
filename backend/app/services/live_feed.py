"""Assembles the Live tab's single feed call: what's happening today, what
just finished, and what's next.

Before this existed, the Live tab could only ever show "the most recent
session with laps" — no concept of a race weekend that's scheduled or in
progress but not yet ingested. `sync_session_catalog()` (session_sync.py)
already writes a Session row for every session of the year the moment OpenF1
lists it, with a real `date_start` even for races months away — this module
is what turns that catalog into a state a screen can branch on.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session as OrmSession

from app.models.models import Constructor, Driver, Race, Result, Session, SessionDriver, SessionLap
from app.ingestion.fetch_openf1 import parse_dt
from app.routers.sessions import session_live, session_track
from app.services.presentation import driver_meta_by_id, TEAM_FALLBACK
from app.services.session_sync import EMBARGO_MARGIN_MINUTES

# How far around "now" a session is even considered for the featured slot.
# Bounds "awaiting_data" so a session OpenF1 never posts data for doesn't
# stay featured forever; bounds "scheduled" so the whole season's skeleton
# rows aren't scanned every request.
FEATURED_LOOKBACK = timedelta(days=2)
FEATURED_LOOKAHEAD = timedelta(days=7)


def determine_state(session: Session, now: datetime, has_laps: bool) -> str:
    """scheduled -> running -> awaiting_data -> completed.

    `has_laps` wins over timing: a session with ingested laps is complete
    regardless of what the clock says (mirrors /api/sessions/latest, which
    has always used "has laps" as its sole definition of done).
    """
    if has_laps:
        return "completed"

    start = parse_dt(session.date_start)
    if start is None:
        return "awaiting_data"  # no schedule info to reason about; treat as pending
    if now < start:
        return "scheduled"

    end = parse_dt(session.date_end) or (start + timedelta(minutes=EMBARGO_MARGIN_MINUTES))
    if now <= end:
        return "running"
    return "awaiting_data"


def _has_laps(db: OrmSession, session_key: int) -> bool:
    return db.query(SessionLap.session_key).filter(SessionLap.session_key == session_key).first() is not None


def _pick_featured(db: OrmSession, now: datetime) -> Session | None:
    """The Race session nearest to now, among ones not yet completed."""
    candidates = (
        db.query(Session)
        .filter(
            Session.session_name == "Race",
            Session.date_start.isnot(None),
            Session.date_start >= (now - FEATURED_LOOKBACK).isoformat(),
            Session.date_start <= (now + FEATURED_LOOKAHEAD).isoformat(),
        )
        .all()
    )
    best: tuple[Session, float] | None = None
    for s in candidates:
        state = determine_state(s, now, _has_laps(db, s.session_key))
        if state == "completed":
            continue
        start = parse_dt(s.date_start)
        if start is None:
            continue
        distance = abs((start - now).total_seconds())
        if best is None or distance < best[1]:
            best = (s, distance)
    return best[0] if best else None


def _year_driver_meta(db: OrmSession, year: int) -> dict[str, dict]:
    """driver_id -> display meta, sourced from the most recently ingested
    session of the year (team colours/headshots are stable within a season,
    so this works even for a session that hasn't been ingested itself yet).
    """
    ref = (
        db.query(Session.session_key)
        .join(SessionDriver, SessionDriver.session_key == Session.session_key)
        .filter(Session.year == year)
        .order_by(Session.date_start.desc())
        .first()
    )
    if not ref:
        return {}
    return driver_meta_by_id(db, ref[0])


def _starting_grid(db: OrmSession, race: Race | None, year: int) -> list[dict] | None:
    """Grid order from Jolpica's pre-race `Result.grid` — the only source for
    this, since OpenF1's session_results doesn't exist until the session ends.
    """
    if not race:
        return None
    rows = (
        db.query(Result.driver_id, Result.grid, Result.constructor_id)
        .filter(Result.race_id == race.race_id, Result.grid.isnot(None))
        .order_by(Result.grid)
        .all()
    )
    if not rows:
        return None

    meta_by_id = _year_driver_meta(db, year)
    driver_ids = [r.driver_id for r in rows]
    drivers = {d.driver_id: d for d in db.query(Driver).filter(Driver.driver_id.in_(driver_ids)).all()}
    constructor_ids = [r.constructor_id for r in rows]
    constructors = dict(
        db.query(Constructor.constructor_id, Constructor.name)
        .filter(Constructor.constructor_id.in_(constructor_ids))
        .all()
    )

    grid = []
    for r in rows:
        m = meta_by_id.get(r.driver_id)
        d = drivers.get(r.driver_id)
        grid.append({
            "grid": r.grid,
            "driverId": r.driver_id,
            "name": m.get("name") if m else (f"{d.given_name} {d.family_name}" if d else None),
            "code": m.get("code") if m else (d.code if d else None),
            "team": m.get("team") if m else constructors.get(r.constructor_id),
            "teamColour": (m.get("teamColour") if m else None) or TEAM_FALLBACK,
            "headshotUrl": m.get("headshotUrl") if m else None,
        })
    return grid


def _upcoming(db: OrmSession, limit: int = 5) -> list[dict]:
    """Same shape/logic as GET /api/races/upcoming, duplicated rather than
    imported — that endpoint lives in the races router, and a service module
    reaching into another router's route function is a layering smell that
    only gets worse as both grow independently.
    """
    today = date.today()
    rows = (
        db.query(Race)
        .filter(Race.date.isnot(None), Race.date >= today.isoformat())
        .order_by(Race.date)
        .limit(limit)
        .all()
    )
    days_to_saturday = (5 - today.weekday()) % 7
    upcoming_saturday = today + timedelta(days=days_to_saturday)
    upcoming_sunday = upcoming_saturday + timedelta(days=1)

    items = []
    for r in rows:
        race_date = date.fromisoformat(r.date)
        items.append({
            "raceId": r.race_id,
            "season": r.season_year,
            "round": r.round,
            "raceName": r.race_name,
            "circuitName": r.circuit_name,
            "country": r.country,
            "locality": r.locality,
            "date": r.date,
            "time": r.race_time,
            "lat": r.lat,
            "lng": r.lng,
            "daysUntil": (race_date - today).days,
            "isThisWeekend": race_date in (upcoming_saturday, upcoming_sunday),
        })
    return items


def get_live_feed(db: OrmSession) -> dict:
    now = datetime.now(timezone.utc)

    featured_session = _pick_featured(db, now)
    featured = None
    if featured_session:
        has_laps = _has_laps(db, featured_session.session_key)
        state = determine_state(featured_session, now, has_laps)
        race = (
            db.query(Race).filter(Race.race_id == featured_session.race_id).first()
            if featured_session.race_id else None
        )
        live_snapshot = session_live(featured_session.session_key, db) if state == "completed" else None
        featured = {
            "sessionKey": featured_session.session_key,
            "state": state,
            "raceId": featured_session.race_id,
            "raceName": race.race_name if race else None,
            "sessionName": featured_session.session_name,
            "dateStart": featured_session.date_start,
            "dateEnd": featured_session.date_end,
            "circuit": featured_session.circuit_short_name,
            "location": featured_session.location,
            "country": featured_session.country_name,
            "startingGrid": (
                _starting_grid(db, race, featured_session.year)
                if state in ("running", "awaiting_data") else None
            ),
            "leaderboard": live_snapshot["leaderboard"] if live_snapshot else None,
            "track": session_track(featured_session.session_key, db),
        }

    last = (
        db.query(Session)
        .join(SessionLap, SessionLap.session_key == Session.session_key)
        .group_by(Session.session_key)
        .order_by(Session.date_start.desc())
        .first()
    )
    last_completed = session_live(last.session_key, db) if last else None

    return {
        "featured": featured,
        "lastCompleted": last_completed,
        "upcoming": {"items": _upcoming(db)},
    }
