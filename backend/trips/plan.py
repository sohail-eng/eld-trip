"""Orchestrate geocoding, routing, and HOS simulation."""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from .hos_engine import HOSSimulator, build_daily_grids, segments_to_json
from .routing import fetch_route, geocode, route_summary


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def plan_trip(
    current_location: str,
    pickup_location: str,
    dropoff_location: str,
    cycle_used_hrs: float,
    trip_start_iso: str | None = None,
    tz_offset_hours: int = 0,
) -> dict[str, Any]:
    cycle_used_hrs = max(0.0, min(70.0, float(cycle_used_hrs)))

    cur = geocode(current_location)
    time.sleep(0.35)
    pik = geocode(pickup_location)
    time.sleep(0.35)
    drp = geocode(dropoff_location)

    order = [(cur.lat, cur.lon), (pik.lat, pik.lon), (drp.lat, drp.lon)]
    route = fetch_route(order)
    info = route_summary(route)

    trip_start = (
        datetime.fromisoformat(trip_start_iso.replace("Z", "+00:00"))
        if trip_start_iso
        else _utc_now()
    )
    if trip_start.tzinfo is None:
        trip_start = trip_start.replace(tzinfo=timezone.utc)

    sim = HOSSimulator(
        trip_start=trip_start,
        cycle_used_hrs=cycle_used_hrs,
        tz_offset_hours=tz_offset_hours,
    )

    legs = info["legs"]
    coords = info["coordinates"]

    # Leg 0: current -> pickup
    if legs:
        leg0 = legs[0]
        dur_m = float(leg0["duration"]) / 60.0
        dist_mi = float(leg0["distance"]) / 1609.344
        sim.add_driving_block(dur_m, dist_mi)

    sim.on_duty_fixed(
        60,
        "Pickup (1 hour on-duty)",
        pik.lat,
        pik.lon,
    )

    # Leg 1: pickup -> dropoff
    if len(legs) > 1:
        leg1 = legs[1]
        dur_m = float(leg1["duration"]) / 60.0
        dist_mi = float(leg1["distance"]) / 1609.344
        sim.add_driving_block(dur_m, dist_mi)

    sim.on_duty_fixed(
        60,
        "Dropoff (1 hour on-duty)",
        drp.lat,
        drp.lon,
    )

    stops_out = [
        {
            "kind": s.kind,
            "at": s.at.isoformat(),
            "duration_min": s.duration_min,
            "note": s.note,
            "lat": s.lat,
            "lon": s.lon,
        }
        for s in sim.stops
    ]

    waypoints = [
        {
            "key": "current",
            "label": cur.display_name,
            "query": current_location,
            "lat": cur.lat,
            "lon": cur.lon,
        },
        {
            "key": "pickup",
            "label": pik.display_name,
            "query": pickup_location,
            "lat": pik.lat,
            "lon": pik.lon,
        },
        {
            "key": "dropoff",
            "label": drp.display_name,
            "query": dropoff_location,
            "lat": drp.lat,
            "lon": drp.lon,
        },
    ]

    return {
        "meta": {
            "assumptions": [
                "Property-carrying CMV, 70 hr / 8 day (simplified rolling counter + 34h restart).",
                "No adverse driving conditions.",
                "11-hour drive / 14-hour duty window after 10 consecutive hours off.",
                "30-minute break before driving beyond 8 hours without a break.",
                "Fueling modeled as 30 minutes on-duty at least every 1,000 miles.",
                "1 hour on-duty for pickup and 1 hour for dropoff.",
                "Trip planning assumes clocks start after a qualifying 10-hour reset (cycle_used only affects the simplified 70-hour bank).",
            ],
            "distance_mi": round(info["distance_mi"], 1),
            "drive_time_h": round(info["duration_h"], 2),
            "cycle_used_hrs": cycle_used_hrs,
            "trip_start": trip_start.isoformat(),
        },
        "route": {
            "type": "LineString",
            "coordinates": coords,
        },
        "waypoints": waypoints,
        "hos": {
            "segments": segments_to_json(sim.segments),
            "stops": stops_out,
            "daily_logs": build_daily_grids(sim.segments, trip_start, tz_offset_hours),
            "final_time": sim.now.isoformat(),
            "rolling_on_duty_hrs_end": round(sim.rolling_70_counter, 2),
        },
    }
