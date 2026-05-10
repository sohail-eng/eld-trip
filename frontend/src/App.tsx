import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { RouteMap } from './components/RouteMap'
import { LogSheets } from './components/LogSheets'
import { RoutePaperForm } from './components/RoutePaperForm'
import { planTrip } from './api'
import type { TripPlanResponse } from './types'
import { localTodayYmd, tripStartIsoFromLocalDate } from './dateUtils'

function guessTzOffset() {
  return -Math.round(new Date().getTimezoneOffset() / 60)
}

export default function App() {
  const [tripDate, setTripDate] = useState(() => localTodayYmd())
  const [current, setCurrent] = useState('Columbus, OH')
  const [pickup, setPickup] = useState('Indianapolis, IN')
  const [dropoff, setDropoff] = useState('Denver, CO')
  const [cycle, setCycle] = useState(12)
  const [tzOffset, setTzOffset] = useState(guessTzOffset)
  const [carrierName, setCarrierName] = useState('')
  const [mainOffice, setMainOffice] = useState('')
  const [homeTerminal, setHomeTerminal] = useState('')
  const [truckNumber, setTruckNumber] = useState('')
  const [trailerNumber, setTrailerNumber] = useState('')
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
        trip_start: tripStartIsoFromLocalDate(tripDate),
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
        <h1>Route, rests, and daily log sheets</h1>
        <p className="hero__sub">
          Full-width steps below: set up your trip, review the map, then read the plan summary and daily log
          grids (15-minute scale).
        </p>
      </header>

      <div className="page-stack">
        <section className="page-card panel panel--paper" aria-label="Trip setup">
          <div className="page-card__head">
            <h2 className="page-card__title">1 · Trip setup</h2>
            <p className="page-card__lede">Driver log–style route information and HOS inputs.</p>
          </div>
          <RoutePaperForm
            tripDate={tripDate}
            setTripDate={setTripDate}
            current={current}
            setCurrent={setCurrent}
            pickup={pickup}
            setPickup={setPickup}
            dropoff={dropoff}
            setDropoff={setDropoff}
            cycle={cycle}
            setCycle={setCycle}
            tzOffset={tzOffset}
            setTzOffset={setTzOffset}
            carrierName={carrierName}
            setCarrierName={setCarrierName}
            mainOffice={mainOffice}
            setMainOffice={setMainOffice}
            homeTerminal={homeTerminal}
            setHomeTerminal={setHomeTerminal}
            truckNumber={truckNumber}
            setTruckNumber={setTruckNumber}
            trailerNumber={trailerNumber}
            setTrailerNumber={setTrailerNumber}
            loading={loading}
            error={error}
            onSubmit={onSubmit}
            result={result}
          />
        </section>

        <section className="page-card panel panel--map" aria-label="Route map">
          <div className="panel__head">
            <h2>2 · Map</h2>
            <span className="pill">OpenStreetMap · OSRM</span>
          </div>
          <RouteMap data={result} />
        </section>

        {result ? (
          <section className="page-card panel panel--paper" aria-label="Plan summary">
            <div className="panel__head panel__head--paper">
              <h2>3 · Plan summary</h2>
            </div>
            <div className="stats stats--paper stats--row">
              <div>
                <span className="muted">Distance</span>
                <strong>{result.meta.distance_mi} mi</strong>
              </div>
              <div>
                <span className="muted">Road time</span>
                <strong>{result.meta.drive_time_h} h</strong>
              </div>
              <div>
                <span className="muted">Rolling on-duty</span>
                <strong>{result.hos.rolling_on_duty_hrs_end} h</strong>
              </div>
            </div>
            <div className="assumptions assumptions--paper assumptions--spaced">
              <h4>Planning assumptions</h4>
              <ul>
                {result.meta.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
            {stopsSummary.length ? (
              <div className="stops stops--paper stops--spaced">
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
        ) : null}

        {result ? (
          <section className="page-card panel panel--logs" aria-label="Daily log sheets">
            <div className="panel__head">
              <h2>4 · Daily log sheets</h2>
              <span className="pill">{result.hos.daily_logs.length} day(s)</span>
            </div>
            <LogSheets
              logs={result.hos.daily_logs}
              cycleUsedHrs={result.meta.cycle_used_hrs}
              rollingOnDutyEnd={result.hos.rolling_on_duty_hrs_end}
            />
          </section>
        ) : null}
      </div>
    </div>
  )
}
