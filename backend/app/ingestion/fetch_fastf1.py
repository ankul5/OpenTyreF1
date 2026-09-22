"""Backfills lap-by-lap data for 2018-2022 from FastF1, the only source that
has it — OpenF1's timing feed only starts in 2023, so these years would
otherwise stay results-only (final classification, no laps) forever.

Laps are stored keyed by `race_id` only, with `session_key` left null: there
is no OpenF1 session for these years (verified: Jolpica and FastF1 round
numbers line up exactly for 2018-2022, no calendar gaps), so these races stay
`replayable: false` from /api/races and keep showing the results-only screen
— this backfill makes the raw lap/tyre-compound data available for future use
(e.g. a lap-time-only view or the ML training set) without pretending a full
OpenF1-shaped session exists.
"""

import logging
import os

import fastf1
import pandas as pd
from sqlalchemy.orm import Session

from app.database import engine, Base, SessionLocal
from app.models.models import Race, Driver, SessionLap

logging.getLogger("fastf1").setLevel(logging.WARNING)

CACHE_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "cache")
os.makedirs(CACHE_DIR, exist_ok=True)
fastf1.Cache.enable_cache(CACHE_DIR)


def _seconds(value) -> float | None:
    if value is None or pd.isna(value):
        return None
    return value.total_seconds()


def _num(value, cast):
    if value is None or pd.isna(value):
        return None
    return cast(value)


def _compound(value) -> str | None:
    # FastF1's Compound column is object-dtype with missing laps stored as
    # the literal string "nan" (not a real NaN) — pd.isna() alone misses it.
    if value is None or pd.isna(value):
        return None
    text = str(value).strip().upper()
    return text if text and text != "NAN" else None


def ingest_fastf1_race(year: int, round_num: int, db: Session | None = None) -> int:
    """Backfill one race's laps. Returns laps inserted, 0 if already done,
    -1 if skipped (no matching Race, no FastF1 data, or every driver code
    was unmappable) — logged either way, never silently fabricated.
    """
    owns_db = db is None
    db = db or SessionLocal()
    race_id = f"{year}_{round_num}"
    try:
        # Never fabricate a Race row — this only fills in laps for a race
        # Jolpica has already ingested (run fetch_jolpica.py first).
        race = db.query(Race).filter(Race.race_id == race_id).first()
        if not race:
            print(f"  [{race_id}] skipped: no Race row (run fetch_jolpica first)")
            return -1

        if db.query(SessionLap.id).filter(SessionLap.race_id == race_id).first():
            print(f"  [{race_id}] skipped: laps already ingested")
            return 0

        session = fastf1.get_session(year, round_num, "R")
        session.load(laps=True, telemetry=False, weather=False, messages=False)
        laps_df = session.laps
        if laps_df is None or laps_df.empty:
            print(f"  [{race_id}] skipped: no FastF1 lap data")
            return -1

        # Match against drivers Jolpica already ingested by their 3-letter
        # code — never fabricate a placeholder driver for an unmapped code.
        code_to_driver_id = {
            d.code: d.driver_id for d in db.query(Driver).all() if d.code
        }

        inserted = 0
        unmapped_codes: set[str] = set()
        for _, row in laps_df.iterrows():
            driver_id = code_to_driver_id.get(str(row.get("Driver") or ""))
            if not driver_id:
                unmapped_codes.add(str(row.get("Driver")))
                continue

            lap_number = _num(row.get("LapNumber"), int)
            if lap_number is None:
                continue

            db.add(SessionLap(
                race_id=race_id,
                driver_id=driver_id,
                session_key=None,
                lap_number=lap_number,
                lap_time_seconds=_seconds(row.get("LapTime")),
                tyre_compound=_compound(row.get("Compound")),
                stint=_num(row.get("Stint"), int),
                position=_num(row.get("Position"), int),
                tyre_life=_num(row.get("TyreLife"), int),
                is_pit_out_lap=row.get("PitOutTime") is not None and not pd.isna(row.get("PitOutTime")),
                sector_1_seconds=_seconds(row.get("Sector1Time")),
                sector_2_seconds=_seconds(row.get("Sector2Time")),
                sector_3_seconds=_seconds(row.get("Sector3Time")),
                speed_trap_kph=_num(row.get("SpeedFL"), float),
            ))
            inserted += 1

        db.commit()
        if unmapped_codes:
            print(f"  [{race_id}] unmapped driver codes, laps skipped: {sorted(unmapped_codes)}")
        print(f"  [{race_id}] inserted {inserted} laps")
        return inserted if inserted else -1

    except Exception as e:
        db.rollback()
        print(f"  [{race_id}] error: {e}")
        return -1
    finally:
        if owns_db:
            db.close()


def ingest_fastf1_range(start_year: int = 2018, end_year: int = 2022) -> None:
    """Backfill every race Jolpica has between start_year and end_year
    inclusive. Idempotent (skips a race that already has laps) and keeps
    going past a single race's failure (FastF1 outage, rate limit) rather
    than aborting the whole run — re-run to pick up whatever failed.
    """
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        races = (
            db.query(Race)
            .filter(Race.season_year >= start_year, Race.season_year <= end_year)
            .order_by(Race.season_year, Race.round)
            .all()
        )
        print(f"--- FastF1 backfill: {len(races)} races, {start_year}-{end_year} ---")

        done, skipped = 0, []
        for r in races:
            print(f"[{r.race_id}] {r.race_name}")
            result = ingest_fastf1_race(r.season_year, r.round, db=db)
            if result > 0:
                done += 1
            elif result == -1:
                skipped.append(r.race_id)

        print(f"--- Backfill complete: {done} races ingested, {len(skipped)} skipped ---")
        if skipped:
            print(f"Skipped (re-run to retry): {skipped}")
    finally:
        db.close()


if __name__ == "__main__":
    import sys

    digits = [a for a in sys.argv[1:] if a.lstrip("-").isdigit()]
    if len(digits) >= 2:
        ingest_fastf1_race(int(digits[0]), int(digits[1]))
    elif len(digits) == 1:
        ingest_fastf1_range(int(digits[0]), int(digits[0]))
    else:
        ingest_fastf1_range()
