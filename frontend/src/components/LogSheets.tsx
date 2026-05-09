import type { DailyLog, DutyStatus } from '../types'

const STATUS_ORDER: DutyStatus[] = ['OFF', 'SB', 'D', 'ON']

const COLORS: Record<DutyStatus, string> = {
  OFF: '#64748b',
  SB: '#6366f1',
  D: '#10b981',
  ON: '#f59e0b',
}

const LABELS: Record<DutyStatus, string> = {
  OFF: 'Off duty',
  SB: 'Sleeper',
  D: 'Driving',
  ON: 'On duty (N/D)',
}

function Timeline({ log }: { log: DailyLog }) {
  const w = 720
  const rowH = 28
  const pad = 8
  const hours = Array.from({ length: 25 }, (_, i) => i)

  return (
    <svg
      className="log-svg"
      viewBox={`0 0 ${w + pad * 2} ${rowH + pad * 2}`}
      role="img"
      aria-label={`Duty timeline for ${log.date}`}
    >
      <rect x={0} y={0} width={w + pad * 2} height={rowH + pad * 2} fill="#0b1220" rx={10} />
      {hours.map((h) => (
        <g key={h}>
          <line
            x1={pad + (h / 24) * w}
            y1={pad}
            x2={pad + (h / 24) * w}
            y2={pad + rowH}
            stroke="#1e293b"
            strokeWidth={h % 6 === 0 ? 1.2 : 0.6}
            opacity={0.9}
          />
          {h % 6 === 0 ? (
            <text
              x={pad + (h / 24) * w + 2}
              y={pad - 2}
              fill="#94a3b8"
              fontSize="10"
              fontFamily="DM Sans, system-ui, sans-serif"
            >
              {h}
            </text>
          ) : null}
        </g>
      ))}
      {log.pieces.map((p, idx) => {
        const x0 = pad + (p.start_min / 1440) * w
        const x1 = pad + (p.end_min / 1440) * w
        const fill = COLORS[p.status] ?? '#64748b'
        return (
          <rect
            key={`${p.status}-${idx}`}
            x={x0}
            y={pad}
            width={Math.max(2, x1 - x0)}
            height={rowH}
            fill={fill}
            opacity={0.92}
            rx={4}
          />
        )
      })}
      <rect
        x={pad}
        y={pad}
        width={w}
        height={rowH}
        fill="none"
        stroke="#334155"
        strokeWidth={1}
        rx={6}
      />
    </svg>
  )
}

export function LogSheets({ logs }: { logs: DailyLog[] }) {
  if (!logs.length) {
    return <p className="muted">No log grids yet.</p>
  }

  return (
    <div className="logs-stack">
      {logs.map((log) => (
        <article key={log.date} className="log-card">
          <header className="log-card__head">
            <div>
              <h3>{log.date}</h3>
              <p className="muted small">
                Drive {log.totals.driving_hrs}h · On-duty (N/D) {log.totals.on_duty_not_driving_hrs}h
              </p>
            </div>
          </header>
          <div className="log-card__legend">
            {STATUS_ORDER.map((s) => (
              <span key={s} className="legend-item">
                <span className="swatch" style={{ background: COLORS[s] }} />
                {LABELS[s]}
              </span>
            ))}
          </div>
          <Timeline log={log} />
          <ul className="piece-list">
            {log.pieces.map((p, i) => (
              <li key={i}>
                <span className="tag" style={{ background: COLORS[p.status] }}>
                  {p.status}
                </span>
                <span>
                  {fmtMin(p.start_min)}–{fmtMin(p.end_min)}
                </span>
                <span className="muted">{p.note}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  )
}

function fmtMin(m: number) {
  const h = Math.floor(m / 60)
  const mm = Math.round(m % 60)
  return `${h.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`
}
