"""Geocoding (Nominatim) and routing (public OSRM demo)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import requests

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
PHOTON_URL = "https://photon.komoot.io/api/"
OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving/{coords}"

USER_AGENT = "SpotterELDPlanner/1.0 (assessment; contact@example.com)"


@dataclass
class GeocodeResult:
    label: str
    lat: float
    lon: float
    display_name: str


def _geocode_photon(query: str, timeout: int = 20) -> GeocodeResult:
    q = (query or "").strip()
    params = {"q": q, "limit": 1}
    headers = {"User-Agent": USER_AGENT}
    r = requests.get(PHOTON_URL, params=params, headers=headers, timeout=timeout)
    r.raise_for_status()
    data = r.json()
    feats = data.get("features") or []
    if not feats:
        raise ValueError(f"No results for location: {q}")
    geom = feats[0].get("geometry") or {}
    coords = geom.get("coordinates") or []
    if len(coords) < 2:
        raise ValueError(f"Invalid geocode response for: {q}")
    lon, lat = float(coords[0]), float(coords[1])
    props = feats[0].get("properties") or {}
    name = props.get("name") or props.get("street") or q
    city = props.get("city") or props.get("county") or ""
    country = props.get("country") or ""
    display = ", ".join(p for p in [name, city, country] if p)
    return GeocodeResult(label=q, lat=lat, lon=lon, display_name=display or q)


def _geocode_nominatim(query: str, timeout: int = 20) -> GeocodeResult:
    q = (query or "").strip()
    params = {"q": q, "format": "json", "limit": 1}
    headers = {"User-Agent": USER_AGENT}
    r = requests.get(NOMINATIM_URL, params=params, headers=headers, timeout=timeout)
    r.raise_for_status()
    data = r.json()
    if not data:
        raise ValueError(f"No results for location: {q}")
    hit = data[0]
    return GeocodeResult(
        label=q,
        lat=float(hit["lat"]),
        lon=float(hit["lon"]),
        display_name=hit.get("display_name", q),
    )


def geocode(query: str, timeout: int = 20) -> GeocodeResult:
    q = (query or "").strip()
    if not q:
        raise ValueError("Location query is empty.")
    try:
        return _geocode_photon(q, timeout=timeout)
    except (requests.HTTPError, ValueError, requests.RequestException):
        return _geocode_nominatim(q, timeout=timeout)


def _format_coords(points: list[tuple[float, float]]) -> str:
    # OSRM expects lon,lat
    return ";".join(f"{lon},{lat}" for lat, lon in points)


def fetch_route(
    latlons: list[tuple[float, float]],
    timeout: int = 30,
) -> dict[str, Any]:
    """
    Ordered route through waypoints. Returns GeoJSON-ish geometry and leg metadata.
    """
    if len(latlons) < 2:
        raise ValueError("Need at least two points for a route.")
    coords = _format_coords(latlons)
    url = OSRM_ROUTE_URL.format(coords=coords)
    params = {"overview": "full", "geometries": "geojson", "steps": "true"}
    headers = {"User-Agent": USER_AGENT}
    r = requests.get(url, params=params, headers=headers, timeout=timeout)
    r.raise_for_status()
    payload = r.json()
    if payload.get("code") != "Ok" or not payload.get("routes"):
        msg = payload.get("message", "Unknown routing error")
        raise ValueError(f"Routing failed: {msg}")
    return payload["routes"][0]


def route_summary(route: dict[str, Any]) -> dict[str, Any]:
    """Meters, seconds, coordinates [[lon, lat], ...]."""
    geom = route.get("geometry") or {}
    coords = geom.get("coordinates") or []
    legs = route.get("legs") or []
    total_m = sum(float(l.get("distance", 0)) for l in legs)
    total_s = sum(float(l.get("duration", 0)) for l in legs)
    return {
        "distance_m": total_m,
        "distance_mi": total_m / 1609.344,
        "duration_s": total_s,
        "duration_h": total_s / 3600.0,
        "coordinates": coords,
        "legs": legs,
    }
