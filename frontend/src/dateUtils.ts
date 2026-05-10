/** Local calendar date YYYY-MM-DD (not UTC midnight). */
export function localTodayYmd(): string {
  const n = new Date()
  const y = n.getFullYear()
  const m = String(n.getMonth() + 1).padStart(2, '0')
  const d = String(n.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatLongDate(ymd: string): string {
  const [y, mo, d] = ymd.split('-').map(Number)
  if (!y || !mo || !d) return ymd
  return new Date(y, mo - 1, d).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** Trip simulation anchor: 6:00 local on the chosen calendar day. */
export function tripStartIsoFromLocalDate(ymd: string): string {
  const [y, mo, d] = ymd.split('-').map(Number)
  return new Date(y, mo - 1, d, 6, 0, 0, 0).toISOString()
}
