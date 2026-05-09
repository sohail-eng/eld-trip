"""
US property-carrying HOS simulation (simplified for planning / education).

Rules modeled (approximate):
- 11-hour driving limit after 10+ consecutive hours off-duty
- 14-hour on-duty window after 10+ consecutive hours off-duty
- 30-minute non-driving break before driving past 8 hours without such a break
- 10 consecutive hours off-duty / sleeper resets 11/14
- 70 hours on-duty in 8 days: simplified as a single rolling counter with optional 34h reset
- Pickup / dropoff: 1 hour on-duty not driving each
- Fuel: 30 minutes on-duty not driving at least every 1,000 miles

Status codes for logs: OFF, SB, D, ON
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from enum import Enum
from typing import Any


class DutyStatus(str, Enum):
    OFF = "OFF"
    SB = "SB"
    D = "D"
    ON = "ON"


MINS = 1
HOUR = 60


@dataclass
class LogSegment:
    status: DutyStatus
    start: datetime
    end: datetime
    note: str = ""

    def duration_hours(self) -> float:
        return (self.end - self.start).total_seconds() / 3600.0


@dataclass
class PlannedStop:
    kind: str
    at: datetime
    duration_min: int
    note: str
    lat: float | None = None
    lon: float | None = None


@dataclass
class HOSSimulator:
    trip_start: datetime
    cycle_used_hrs: float
    tz_offset_hours: int = 0

    now: datetime = field(init=False)
    segments: list[LogSegment] = field(default_factory=list)
    stops: list[PlannedStop] = field(default_factory=list)

    # Clocks (minutes)
    driving_since_reset: float = 0.0
    on_duty_since_reset: float = 0.0
    driving_since_break: float = 0.0
    off_streak_min: float = 0.0
    since_last_30_break_driving: float = 0.0

    rolling_70_counter: float = 0.0
    miles_since_fuel: float = 0.0
    miles_pending: float = 0.0
    pending_drive_min: float = 0.0

    def __post_init__(self) -> None:
        self.now = self.trip_start
        self.rolling_70_counter = max(0.0, float(self.cycle_used_hrs))

    def _append(self, status: DutyStatus, minutes: float, note: str = "") -> None:
        if minutes <= 0:
            return
        end = self.now + timedelta(minutes=minutes)
        if self.segments and self.segments[-1].status == status:
            self.segments[-1].end = end
            if note:
                self.segments[-1].note = note
        else:
            self.segments.append(LogSegment(status, self.now, end, note))
        self.now = end

        if status in (DutyStatus.D, DutyStatus.ON):
            self.rolling_70_counter += minutes / 60.0
            self.off_streak_min = 0.0
        elif status in (DutyStatus.OFF, DutyStatus.SB):
            self.off_streak_min += minutes

    def _maybe_reset_clocks(self) -> None:
        if self.off_streak_min >= 10 * HOUR:
            self.driving_since_reset = 0.0
            self.on_duty_since_reset = 0.0
            self.driving_since_break = 0.0
            self.since_last_30_break_driving = 0.0

    def _need_34h_restart(self) -> bool:
        return self.rolling_70_counter > 70.0 + 1e-6

    def _take_break_30(self) -> None:
        self.stops.append(
            PlannedStop("rest", self.now, 30, "30-minute break (8+ hours driving)", None, None)
        )
        self._append(DutyStatus.OFF, 30, "30-minute break")
        self.driving_since_break = 0.0
        self.since_last_30_break_driving = 0.0
        self._maybe_reset_clocks()

    def _take_10h_reset(self) -> None:
        self.stops.append(
            PlannedStop("rest", self.now, 600, "10-hour off-duty reset", None, None)
        )
        self._append(DutyStatus.SB, 600, "10-hour reset (sleeper/off-duty)")
        self._maybe_reset_clocks()

    def _take_34h_restart(self) -> None:
        self.stops.append(
            PlannedStop("restart", self.now, 34 * 60, "34-hour restart (70-hour recap)", None, None)
        )
        self._append(DutyStatus.OFF, 34 * 60, "34-hour restart")
        self.rolling_70_counter = 0.0
        self.driving_since_reset = 0.0
        self.on_duty_since_reset = 0.0
        self.driving_since_break = 0.0
        self.since_last_30_break_driving = 0.0
        self.off_streak_min = 34 * 60

    def _fuel_stop(self) -> None:
        self.stops.append(
            PlannedStop("fuel", self.now, 30, "Fueling (≤1000 mi)", None, None)
        )
        self._append(DutyStatus.ON, 30, "Fueling / on-duty not driving")
        self.on_duty_since_reset += 30
        self.miles_since_fuel = 0.0

    def on_duty_fixed(self, minutes: int, note: str, lat: float | None, lon: float | None) -> None:
        self.stops.append(PlannedStop("appointment", self.now, minutes, note, lat, lon))
        self._append(DutyStatus.ON, float(minutes), note)
        self.on_duty_since_reset += minutes
        # Appointment time counts against 14h window
        self._maybe_reset_clocks()

    def add_driving_block(self, minutes: float, miles: float) -> None:
        self.miles_pending = miles
        self.pending_drive_min = minutes
        self._drive_loop()

    def _drive_loop(self) -> None:
        while self.pending_drive_min > 1e-6:
            if self._need_34h_restart():
                self._take_34h_restart()
                continue

            if self.driving_since_break >= 8 * HOUR - 1e-6:
                self._take_break_30()
                continue

            if (
                self.driving_since_reset >= 11 * HOUR - 1e-6
                or self.on_duty_since_reset >= 14 * HOUR - 1e-6
            ):
                self._take_10h_reset()
                continue

            chunk = min(
                self.pending_drive_min,
                11 * HOUR - self.driving_since_reset,
                14 * HOUR - self.on_duty_since_reset,
                8 * HOUR - self.driving_since_break,
            )
            if chunk < 1:
                chunk = min(self.pending_drive_min, 1.0)

            miles_this = (
                (chunk / self.pending_drive_min) * self.miles_pending if self.pending_drive_min else 0.0
            )
            self._append(DutyStatus.D, chunk, "Driving")
            self.driving_since_reset += chunk
            self.on_duty_since_reset += chunk
            self.driving_since_break += chunk
            self.since_last_30_break_driving += chunk
            self.pending_drive_min -= chunk
            self.miles_pending -= miles_this
            self.miles_since_fuel += miles_this

            while self.miles_since_fuel >= 1000 - 1e-6:
                self._fuel_stop()

            self._maybe_reset_clocks()


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def build_daily_grids(
    segments: list[LogSegment],
    trip_start: datetime,
    tz_offset_hours: int = 0,
) -> list[dict[str, Any]]:
    """Split segments on local midnights (UTC + tz_offset_hours) for log sheets."""
    if not segments:
        return []

    def day_bounds_utc(d: date) -> tuple[datetime, datetime]:
        local_mid = datetime(d.year, d.month, d.day)
        start_utc = _as_utc(local_mid - timedelta(hours=tz_offset_hours))
        end_utc = start_utc + timedelta(days=1)
        return start_utc, end_utc

    pieces_by_day: dict[date, list[dict[str, Any]]] = defaultdict(list)

    for seg in segments:
        cur = _as_utc(seg.start)
        end = _as_utc(seg.end)
        if end <= cur:
            continue
        while cur < end:
            disp_naive = (_as_utc(cur) + timedelta(hours=tz_offset_hours)).replace(tzinfo=None)
            d = disp_naive.date()
            day_start_utc, day_end_utc = day_bounds_utc(d)
            chunk_end = min(end, day_end_utc)
            if chunk_end <= cur:
                cur = chunk_end
                continue
            ls = (_as_utc(cur) + timedelta(hours=tz_offset_hours)).replace(tzinfo=None)
            le = (_as_utc(chunk_end) + timedelta(hours=tz_offset_hours)).replace(tzinfo=None)
            day_origin = datetime.combine(d, datetime.min.time())
            start_min = (ls - day_origin).total_seconds() / 60.0
            end_min = (le - day_origin).total_seconds() / 60.0
            start_min = max(0.0, min(1440.0, start_min))
            end_min = max(0.0, min(1440.0, end_min))
            pieces_by_day[d].append(
                {
                    "status": seg.status.value,
                    "start_min": round(start_min, 2),
                    "end_min": round(end_min, 2),
                    "note": seg.note,
                }
            )
            cur = chunk_end

    grids: list[dict[str, Any]] = []
    for d in sorted(pieces_by_day.keys()):
        day_start_utc, day_end_utc = day_bounds_utc(d)
        total_d = sum(
            (
                min(_as_utc(seg.end), day_end_utc) - max(_as_utc(seg.start), day_start_utc)
            ).total_seconds()
            / 3600.0
            for seg in segments
            if _as_utc(seg.end) > day_start_utc
            and _as_utc(seg.start) < day_end_utc
            and seg.status == DutyStatus.D
        )
        total_on = sum(
            (
                min(_as_utc(seg.end), day_end_utc) - max(_as_utc(seg.start), day_start_utc)
            ).total_seconds()
            / 3600.0
            for seg in segments
            if _as_utc(seg.end) > day_start_utc
            and _as_utc(seg.start) < day_end_utc
            and seg.status == DutyStatus.ON
        )
        hour_cells = [{"status": None, "label": ""} for _ in range(24)]
        for p in pieces_by_day[d]:
            h0 = int(p["start_min"] // 60)
            h1 = min(24, int((p["end_min"] - 1e-6) // 60) + 1)
            for h in range(max(0, h0), h1):
                hour_cells[h]["status"] = p["status"]
                hour_cells[h]["label"] = p.get("note") or p["status"]

        grids.append(
            {
                "date": d.isoformat(),
                "pieces": pieces_by_day[d],
                "hour_cells": hour_cells,
                "totals": {
                    "driving_hrs": round(total_d, 2),
                    "on_duty_not_driving_hrs": round(total_on, 2),
                },
            }
        )
    return grids


def segments_to_json(segments: list[LogSegment]) -> list[dict[str, Any]]:
    return [
        {
            "status": s.status.value,
            "start": s.start.isoformat(),
            "end": s.end.isoformat(),
            "hours": round(s.duration_hours(), 3),
            "note": s.note,
        }
        for s in segments
    ]
