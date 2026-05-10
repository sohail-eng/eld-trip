import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { TripPlanResponse, Waypoint } from '../types'

const lime = '#f59e0b'
const amber = '#ea580c'
const rose = '#b45309'

function iconForWaypoint(wp: Waypoint) {
  const color = wp.key === 'current' ? lime : wp.key === 'pickup' ? amber : rose
  return L.divIcon({
    className: 'eld-marker',
    html: `<span style="
      display:block;width:14px;height:14px;border-radius:50%;
      background:${color};border:2px solid #0f172a;box-shadow:0 0 0 2px rgba(15,23,42,0.35);
    "></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

function FitBounds({ coords }: { coords: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (coords.length < 2) return
    const latlngs = coords.map(([lon, lat]) => L.latLng(lat, lon))
    map.fitBounds(L.latLngBounds(latlngs), { padding: [48, 48], maxZoom: 12 })
  }, [map, coords])
  return null
}

export function RouteMap({ data }: { data: TripPlanResponse | null }) {
  const coords = data?.route.coordinates ?? []
  const latlngs: [number, number][] = useMemo(
    () => coords.map(([lon, lat]) => [lat, lon] as [number, number]),
    [coords],
  )

  const center = useMemo((): [number, number] => {
    if (!latlngs.length) return [39.8283, -98.5795]
    const mid = latlngs[Math.floor(latlngs.length / 2)]
    return mid
  }, [latlngs])

  if (!data || latlngs.length < 2) {
    return (
      <div className="map-shell map-shell--empty">
        <p className="muted">Plan a trip to render the route on OpenStreetMap.</p>
      </div>
    )
  }

  return (
    <div className="map-shell">
      <MapContainer center={center} zoom={5} className="map-canvas" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds coords={coords} />
        <Polyline positions={latlngs} pathOptions={{ color: '#ea580c', weight: 5, opacity: 0.92 }} />
        {data.waypoints.map((wp) => (
          <Marker key={wp.key} position={[wp.lat, wp.lon]} icon={iconForWaypoint(wp)}>
            <Popup>
              <strong className="popup-title">{wp.key}</strong>
              <div className="popup-body">{wp.label}</div>
            </Popup>
          </Marker>
        ))}
        {data.hos.stops
          .filter((s) => s.lat != null && s.lon != null)
          .map((s, i) => (
            <Marker
              key={`stop-${i}`}
              position={[s.lat as number, s.lon as number]}
              icon={L.divIcon({
                className: 'eld-marker eld-marker--stop',
                html: `<span style="
                  display:flex;align-items:center;justify-content:center;
                  width:22px;height:22px;border-radius:8px;
                  background:#1e293b;color:#e2e8f0;font-size:10px;font-weight:700;
                  border:1px solid #f59e0b;
                ">S</span>`,
                iconSize: [22, 22],
                iconAnchor: [11, 11],
              })}
            >
              <Popup>
                <strong>{s.kind}</strong>
                <div>{s.note}</div>
                <div className="muted small">{new Date(s.at).toLocaleString()}</div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  )
}
