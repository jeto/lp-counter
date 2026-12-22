// Date and time helpers for the counter page and the log. All in local time.

const pad = (n) => String(n).padStart(2, '0')

export function dayKey(timestamp) {
  const d = new Date(timestamp)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function previousDayKey(timestamp) {
  const d = new Date(timestamp)
  d.setDate(d.getDate() - 1)
  return dayKey(d.getTime())
}

export function countToday(entries, now = Date.now()) {
  const today = dayKey(now)
  return entries.filter((e) => dayKey(e) === today).length
}

function dayLabel(key, now, locale) {
  if (key === dayKey(now)) return 'Today'
  if (key === previousDayKey(now)) return 'Yesterday'
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// [{ key, label, entries }] with the newest day first and the newest entry
// first inside each day.
export function groupByDay(entries, now = Date.now(), locale = undefined) {
  const groups = new Map()
  for (const timestamp of entries.toSorted((a, b) => b - a)) {
    const key = dayKey(timestamp)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(timestamp)
  }
  return [...groups].map(([key, list]) => ({ key, label: dayLabel(key, now, locale), entries: list }))
}

export function formatTime(timestamp, locale = undefined) {
  return new Date(timestamp).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}
