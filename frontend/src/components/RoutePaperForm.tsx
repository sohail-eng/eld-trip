import type { FormEvent } from 'react'
import type { TripPlanResponse } from '../types'
import { formatLongDate } from '../dateUtils'

type Props = {
  tripDate: string
  setTripDate: (v: string) => void
  current: string
  setCurrent: (v: string) => void
  pickup: string
  setPickup: (v: string) => void
  dropoff: string
  setDropoff: (v: string) => void
  cycle: number
  setCycle: (v: number) => void
  tzOffset: number
  setTzOffset: (v: number) => void
  carrierName: string
  setCarrierName: (v: string) => void
  mainOffice: string
  setMainOffice: (v: string) => void
  homeTerminal: string
  setHomeTerminal: (v: string) => void
  truckNumber: string
  setTruckNumber: (v: string) => void
  trailerNumber: string
  setTrailerNumber: (v: string) => void
  loading: boolean
  error: string | null
  onSubmit: (e: FormEvent) => void
  result: TripPlanResponse | null
}

export function RoutePaperForm({
  tripDate,
  setTripDate,
  current,
  setCurrent,
  pickup,
  setPickup,
  dropoff,
  setDropoff,
  cycle,
  setCycle,
  tzOffset,
  setTzOffset,
  carrierName,
  setCarrierName,
  mainOffice,
  setMainOffice,
  homeTerminal,
  setHomeTerminal,
  truckNumber,
  setTruckNumber,
  trailerNumber,
  setTrailerNumber,
  loading,
  error,
  onSubmit,
  result,
}: Props) {
  const fromDisplay = result?.waypoints.find((w) => w.key === 'current')?.label ?? current
  const toDisplay = result?.waypoints.find((w) => w.key === 'dropoff')?.label ?? dropoff
  const milesDrive = result ? Math.round(result.meta.distance_mi) : ''
  const milesTotal = result ? Math.round(result.meta.distance_mi) : ''

  return (
    <form className="paper-form" onSubmit={onSubmit}>
      <header className="paper-form__title">
        <h2 className="paper-form__h2">Driver&apos;s daily log — route information</h2>
        <p className="paper-form__hint">
          Enter your run details below. Planning uses current location, pickup, and dropoff; other fields
          appear on printed-style log sheets.
        </p>
      </header>

      <section className="form-stack__section">
        <h3 className="form-stack__section-title">
          <span className="form-stack__section-icon" aria-hidden>
            ◐
          </span>
          Trip start
        </h3>
        <p className="form-stack__section-desc">Log date and simulation start (6:00 local on this day).</p>
        <label className="paper-form__field paper-form__field--full">
          <span className="paper-form__label-strong">Date</span>
          <input
            type="date"
            className="paper-form__input paper-form__input--date"
            value={tripDate}
            onChange={(e) => setTripDate(e.target.value)}
            required
          />
          <span className="paper-form__date-pretty">{formatLongDate(tripDate)}</span>
        </label>
      </section>

      <section className="form-stack__section">
        <h3 className="form-stack__section-title">
          <span className="form-stack__section-icon" aria-hidden>
            ⌖
          </span>
          Route
        </h3>
        <div className="paper-form__grid paper-form__grid--route">
          <label className="paper-form__field paper-form__field--full">
            <span className="paper-form__label-strong">From</span>
            <input
              className="paper-form__input"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="City, state or address"
              required
            />
            {result ? <span className="paper-form__resolved">Resolved: {fromDisplay}</span> : null}
          </label>
          <label className="paper-form__field paper-form__field--full">
            <span className="paper-form__label-strong">Pickup location</span>
            <input
              className="paper-form__input"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="Shipper / pickup address"
              required
            />
          </label>
          <label className="paper-form__field paper-form__field--full">
            <span className="paper-form__label-strong">To (final dropoff)</span>
            <input
              className="paper-form__input"
              value={dropoff}
              onChange={(e) => setDropoff(e.target.value)}
              placeholder="City, state or address"
              required
            />
            {result ? <span className="paper-form__resolved">Resolved: {toDisplay}</span> : null}
          </label>
        </div>
      </section>

      <section className="form-stack__section">
        <h3 className="form-stack__section-title">
          <span className="form-stack__section-icon" aria-hidden>
            ⌂
          </span>
          Carrier
        </h3>
        <div className="paper-form__grid paper-form__grid--carrier">
          <label className="paper-form__field">
            <span className="paper-form__label-strong">Name of carrier</span>
            <input
              className="paper-form__input"
              value={carrierName}
              onChange={(e) => setCarrierName(e.target.value)}
              placeholder="Carrier or carriers"
            />
          </label>
          <label className="paper-form__field">
            <span className="paper-form__label-strong">Main office address</span>
            <input
              className="paper-form__input"
              value={mainOffice}
              onChange={(e) => setMainOffice(e.target.value)}
              placeholder="Street, city, state"
            />
          </label>
          <label className="paper-form__field paper-form__field--full">
            <span className="paper-form__label-strong">Home terminal address</span>
            <input
              className="paper-form__input"
              value={homeTerminal}
              onChange={(e) => setHomeTerminal(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="form-stack__section">
        <h3 className="form-stack__section-title">
          <span className="form-stack__section-icon" aria-hidden>
            ⛟
          </span>
          Equipment &amp; mileage
        </h3>
        <div className="paper-form__grid paper-form__grid--vehicle">
          <label className="paper-form__field paper-form__field--full">
            <span className="paper-form__label-strong">Truck / tractor no. or plate &amp; state</span>
            <input
              className="paper-form__input"
              value={truckNumber}
              onChange={(e) => setTruckNumber(e.target.value)}
              placeholder="e.g. 4821 / ABC-1234 OH"
            />
          </label>
          <label className="paper-form__field paper-form__field--full">
            <span className="paper-form__label-strong">Trailer no. or plate &amp; state</span>
            <input
              className="paper-form__input"
              value={trailerNumber}
              onChange={(e) => setTrailerNumber(e.target.value)}
            />
          </label>
          <label className="paper-form__field">
            <span className="paper-form__label-strong">Total miles driving (plan)</span>
            <input
              className="paper-form__input"
              readOnly
              value={milesDrive === '' ? '—' : String(milesDrive)}
            />
          </label>
          <label className="paper-form__field">
            <span className="paper-form__label-strong">Total mileage (plan)</span>
            <input
              className="paper-form__input"
              readOnly
              value={milesTotal === '' ? '—' : String(milesTotal)}
            />
          </label>
        </div>
      </section>

      <section className="form-stack__section">
        <h3 className="form-stack__section-title">
          <span className="form-stack__section-icon" aria-hidden>
            ◷
          </span>
          Hours of service
        </h3>
        <div className="paper-form__grid paper-form__grid--hos">
          <label className="paper-form__field">
            <span className="paper-form__label-strong">Current cycle used (hrs)</span>
            <input
              className="paper-form__input"
              type="number"
              min={0}
              max={70}
              step={0.5}
              value={cycle}
              onChange={(e) => setCycle(Number(e.target.value))}
            />
          </label>
          <label className="paper-form__field">
            <span className="paper-form__label-strong">TZ offset (UTC+)</span>
            <input
              className="paper-form__input"
              type="number"
              min={-12}
              max={14}
              value={tzOffset}
              onChange={(e) => setTzOffset(Number(e.target.value))}
            />
          </label>
        </div>
      </section>

      <div className="form-stack__footer">
        <button className="paper-form__submit" type="submit" disabled={loading}>
          {loading ? 'Building route & logs…' : 'Build route & fill log grids'}
        </button>
        {error ? <div className="paper-form__alert">{error}</div> : null}
      </div>
    </form>
  )
}
