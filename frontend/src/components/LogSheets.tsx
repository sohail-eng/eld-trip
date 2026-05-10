import { useMemo, useState } from 'react'
import type { DailyLog, DutyStatus } from '../types'

const STATUS_ORDER: DutyStatus[] = ['OFF', 'SB', 'D', 'ON']

const ROW_INDEX: Record<DutyStatus, number> = {
  OFF: 0,
  SB: 1,
  D: 2,
  ON: 3,
}

/** Line ink on the graph — warm orange per paper-log style */
const LINE_STROKE = '#c2410c'
const LINE_WIDTH = 2.2

const FILL_SOFT: Record<DutyStatus, string> = {
  OFF: 'rgba(100, 116, 139, 0.15)',
  SB: 'rgba(99, 102, 241, 0.12)',
  D: 'rgba(234, 88, 12, 0.12)',
  ON: 'rgba(245, 158, 11, 0.2)',
}

const LABELS = [
  'Off duty',
  'Sleeper berth',
  'Driving',
  'On duty (not driving)',
] as const

type RecapProps = {
  cycleUsedHrs: number
  rollingOnDutyEnd: number
}

function hoursByStatus(log: DailyLog): Record<DutyStatus, number> {
  const acc: Record<DutyStatus, number> = { OFF: 0, SB: 0, D: 0, ON: 0 }
  for (const p of log.pieces) {
    const h = (p.end_min - p.start_min) / 60
    acc[p.status] += h
  }
  return acc
}

function PaperGrid({ log }: { log: DailyLog }) {
  const labelW = 108
  const totalW = 52
  const graphW = 640
  const rowH = 40
  const padT = 36
  const padL = 8
  const padB = 22
  const h = padT + rowH * 4 + padB
  const w = padL + labelW + graphW + totalW

  const totals = hoursByStatus(log)

  const pathD = useMemo(() => {
    const sorted = [...log.pieces].sort((a, b) => a.start_min - b.start_min)
    if (!sorted.length) return ''
    const xAt = (minutes: number) => padL + labelW + (minutes / 1440) * graphW
    const yAtRow = (row: number) => padT + row * rowH + rowH / 2
    let curX = xAt(sorted[0].start_min)
    let curY = yAtRow(ROW_INDEX[sorted[0].status])
    const parts = [`M ${curX} ${curY}`]
    for (const p of sorted) {
      const y = yAtRow(ROW_INDEX[p.status])
      const x0 = xAt(p.start_min)
      const x1 = xAt(p.end_min)
      if (Math.abs(x0 - curX) > 0.05) parts.push(`L ${x0} ${curY}`)
      if (Math.abs(y - curY) > 0.05) parts.push(`L ${x0} ${y}`)
      if (Math.abs(x1 - x0) > 0.05) parts.push(`L ${x1} ${y}`)
      curX = x1
      curY = y
    }
    return parts.join(' ')
  }, [log.pieces, padL, labelW, graphW, padT, rowH])

  const xAt = (minutes: number) => padL + labelW + (minutes / 1440) * graphW
  const quarters = Array.from({ length: 96 }, (_, i) => i)
  const hourTicks = [0, 4, 8, 12, 16, 20, 24]

  return (
    <svg className="paper-grid-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Log grid ${log.date}`}>
      <rect x={0} y={0} width={w} height={h} fill="#fffdf8" stroke="#d6bc94" strokeWidth={1} />

      <text x={padL + labelW + graphW / 2} y={18} textAnchor="middle" fill="#44403c" fontSize="11" fontWeight="600">
        Midnight — Noon — Midnight
      </text>

      {LABELS.map((lbl, row) => (
        <text
          key={lbl}
          x={padL + 6}
          y={padT + row * rowH + rowH / 2 + 4}
          fill="#292524"
          fontSize="11"
          fontWeight="500"
        >
          {lbl}
        </text>
      ))}

      {quarters.map((q) => {
        const m = q * 15
        const x = xAt(m)
        const isHour = q % 4 === 0
        return (
          <line
            key={q}
            x1={x}
            y1={padT}
            x2={x}
            y2={padT + rowH * 4}
            stroke={isHour ? '#a8a29e' : '#e7e5e4'}
            strokeWidth={isHour ? 1 : 0.5}
          />
        )
      })}

      {hourTicks.map((hr) => {
        const x = xAt(hr * 60)
        return (
          <text key={hr} x={x - (hr === 24 ? 8 : 0)} y={h - 6} textAnchor={hr === 24 ? 'end' : 'middle'} fill="#57534e" fontSize="10">
            {hr === 24 ? '24' : hr}
          </text>
        )
      })}

      {log.pieces.map((p, idx) => {
        const row = ROW_INDEX[p.status]
        const x0 = xAt(p.start_min)
        const x1 = xAt(p.end_min)
        const y0 = padT + row * rowH + 2
        return (
          <rect
            key={`fill-${idx}`}
            x={x0}
            y={y0}
            width={Math.max(1, x1 - x0)}
            height={rowH - 4}
            fill={FILL_SOFT[p.status]}
            pointerEvents="none"
          />
        )
      })}

      <path d={pathD} fill="none" stroke={LINE_STROKE} strokeWidth={LINE_WIDTH} strokeLinecap="square" strokeLinejoin="round" />

      {LABELS.map((_, row) => (
        <line
          key={`rowline-${row}`}
          x1={padL + labelW}
          y1={padT + row * rowH}
          x2={padL + labelW + graphW}
          y2={padT + row * rowH}
          stroke="#d6d3d1"
          strokeWidth={1}
        />
      ))}
      <line
        x1={padL + labelW}
        y1={padT + rowH * 4}
        x2={padL + labelW + graphW}
        y2={padT + rowH * 4}
        stroke="#d6d3d1"
        strokeWidth={1}
      />

      <text x={padL + labelW + graphW + 8} y={padT - 6} fill="#44403c" fontSize="10" fontWeight="600">
        Total hrs
      </text>
      {STATUS_ORDER.map((st, row) => (
        <text
          key={st}
          x={padL + labelW + graphW + 8}
          y={padT + row * rowH + rowH / 2 + 4}
          fill="#1c1917"
          fontSize="12"
          fontWeight="600"
        >
          {totals[st].toFixed(2)}
        </text>
      ))}
    </svg>
  )
}

function Remarks({ log }: { log: DailyLog }) {
  const text = log.pieces
    .map((p) => {
      const a = fmtMin(p.start_min)
      const b = fmtMin(p.end_min)
      return `${a}–${b} ${p.status}: ${p.note || p.status}`
    })
    .join('\n')

  return (
    <div className="paper-remarks">
      <h4 className="paper-remarks__title">Remarks (duty changes)</h4>
      <textarea className="paper-remarks__area" readOnly value={text} rows={Math.min(8, 3 + log.pieces.length)} />
      <p className="paper-remarks__fine">
        Enter name of place reported / released and when each change of duty occurred — auto-filled from the plan.
      </p>
    </div>
  )
}

function RecapTable({ cycleUsedHrs, rollingOnDutyEnd }: RecapProps) {
  const c = Math.min(70, Math.max(0, rollingOnDutyEnd))
  const avail = Math.max(0, 70 - c)
  return (
    <div className="paper-recap">
      <h4 className="paper-recap__title">Recap — 70 hour / 8 day (planning summary)</h4>
      <table className="paper-recap__table">
        <thead>
          <tr>
            <th />
            <th>A — On duty (incl. today, simplified)</th>
            <th>B — Available (70 − A, approx.)</th>
            <th>C — Rolling on-duty after trip</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>70 hr / 8 day</th>
            <td>{c.toFixed(1)}</td>
            <td>{avail.toFixed(1)}</td>
            <td>{rollingOnDutyEnd.toFixed(1)}</td>
          </tr>
        </tbody>
      </table>
      <p className="paper-recap__note">
        Cycle used before trip: {cycleUsedHrs} h. *If you take 34 consecutive hours off duty you reset availability
        (simplified model in this app).
      </p>
    </div>
  )
}

export function LogSheets({
  logs,
  cycleUsedHrs,
  rollingOnDutyEnd,
}: {
  logs: DailyLog[]
  cycleUsedHrs: number
  rollingOnDutyEnd: number
}) {
  const [activeIdx, setActiveIdx] = useState(0)

  if (!logs.length) {
    return <p className="muted paper-muted">No log grids yet. Submit the route form to generate sheets.</p>
  }

  const log = logs[Math.min(activeIdx, logs.length - 1)]

  return (
    <div className="logs-stack">
      {logs.length > 1 ? (
        <div className="log-day-tabs">
          {logs.map((l, i) => (
            <button
              key={l.date}
              type="button"
              className={`log-day-tab ${i === activeIdx ? 'log-day-tab--on' : ''}`}
              onClick={() => setActiveIdx(i)}
            >
              {l.date}
            </button>
          ))}
        </div>
      ) : null}

      <article className="log-sheet-paper">
        <header className="log-sheet-paper__head">
          <h3>Driver&apos;s daily log (24 hours)</h3>
          <p className="log-sheet-paper__date">
            Date: <strong>{log.date}</strong>
          </p>
        </header>

        <div className="log-sheet-paper__legend">
          {STATUS_ORDER.map((s) => (
            <span key={s} className="log-sheet-paper__legend-item">
              <span className="log-sheet-paper__swatch" style={{ background: FILL_SOFT[s], borderColor: LINE_STROKE }} />
              {LABELS[ROW_INDEX[s]]}
            </span>
          ))}
          <span className="log-sheet-paper__legend-line">
            <svg width={28} height={8} aria-hidden>
              <line x1={2} y1={4} x2={26} y2={4} stroke={LINE_STROKE} strokeWidth={2} />
            </svg>
            Graph line
          </span>
        </div>

        <PaperGrid log={log} />

        <div className="log-sheet-paper__totals">
          <span>
            Driving: <strong>{log.totals.driving_hrs} h</strong>
          </span>
          <span>
            On duty (N/D): <strong>{log.totals.on_duty_not_driving_hrs} h</strong>
          </span>
        </div>

        <Remarks log={log} />
        <RecapTable cycleUsedHrs={cycleUsedHrs} rollingOnDutyEnd={rollingOnDutyEnd} />
      </article>
    </div>
  )
}

function fmtMin(m: number) {
  const h = Math.floor(m / 60)
  const mm = Math.round(m % 60)
  return `${h.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`
}
