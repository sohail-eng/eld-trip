import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { RouteMap } from './components/RouteMap'
import { LogSheets } from './components/LogSheets'
import { planTrip } from './api'
import type { TripPlanResponse } from './types'

function guessTzOffset() {
  return -Math.round(new Date().getTimezoneOffset() / 60)
}

export default function App() {
  const [current, setCurrent] = useState('Columbus, OH')
  const [pickup, setPickup] = useState('Indianapolis, IN')
  const [dropoff, setDropoff] = useState('Denver, CO')
  const [cycle, setCycle] = useState(12)
  const [tzOffset, setTzOffset] = useState(guessTzOffset)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TripPlanResponse | null>(null)

  const stopsSummary = useMemo(() => {
    if (!result) return []
    return result.hos.stops
  }, [result])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const data = await planTrip({
        current_location: current,
        pickup_location: pickup,
        dropoff_location: dropoff,
        cycle_used_hrs: cycle,
        tz_offset_hours: tzOffset,
      })
      setResult(data)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        (err as Error)?.message ||
        'Request failed'
      setError(typeof msg === 'string' ? msg : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <div className="hero__badge">ELD trip planner</div>
        <h1>Route, rests, and log sheets in one flow</h1>
        <p className="hero__sub">
          Property-carrying 70-hour / 8-day preview with OSRM routing and OpenStreetMap. Fueling, breaks,
          and resets are modeled for planning — verify against your ELD provider.
        </p>
      </header>

      <div className="layout">
        <section className="panel">
          <form className="form" onSubmit={onSubmit}>
            <label>
              Current location
              <input value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </label>
            <label>
              Pickup
              <input value={pickup} onChange={(e) => setPickup(e.target.value)} required />
            </label>
            <label>
              Dropoff
              <input value={dropoff} onChange={(e) => setDropoff(e.target.value)} required />
            </label>
            <div className="row">
              <label>
                Cycle used (hrs)
                <input
                  type="number"
                  min={0}
                  max={70}
                  step={0.5}
                  value={cycle}
                  onChange={(e) => setCycle(Number(e.target.value))}
                />
              </label>
              <label>
                TZ offset (UTC+)
                <input
                  type="number"
                  min={-12}
                  max={14}
                  value={tzOffset}
                  onChange={(e) => setTzOffset(Number(e.target.value))}
                />
              </label>
            </div>
            <button className="primary" type="submit" disabled={loading}>
              {loading ? 'Planning…' : 'Build plan'}
            </button>
            {error ? <div className="alert">{error}</div> : null}
          </form>

          {result ? (
            <div className="stats">
              <div>
                <span className="muted">Distance</span>
                <strong>{result.meta.distance_mi} mi</strong>
              </div>
              <div>
                <span className="muted">Road time</span>
                <strong>{result.meta.drive_time_h} h</strong>
              </div>
              <div>
                <span className="muted">Rolling on-duty end</span>
                <strong>{result.hos.rolling_on_duty_hrs_end} h</strong>
              </div>
            </div>
          ) : null}

          {result ? (
            <div className="assumptions">
              <h4>Assumptions</h4>
              <ul>
                {result.meta.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {stopsSummary.length ? (
            <div className="stops">
              <h4>Planned stops</h4>
              <ol>
                {stopsSummary.map((s, i) => (
                  <li key={`${s.at}-${i}`}>
                    <div className="stop-title">{s.note}</div>
                    <div className="muted small">
                      {s.duration_min} min · {new Date(s.at).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </section>

        <section className="panel panel--wide">
          <div className="panel__head">
            <h2>Map</h2>
            <span className="pill">OSM tiles · OSRM route</span>
          </div>
          <RouteMap data={result} />
        </section>
      </div>

      {result ? (
        <section className="panel logs-panel">
          <div className="panel__head">
            <h2>Daily log sheets</h2>
            <span className="pill">{result.hos.daily_logs.length} days</span>
          </div>
          <LogSheets logs={result.hos.daily_logs} />
        </section>
      ) : null}
    </div>
  )
}
