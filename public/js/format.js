// Date and time helpers for the counter page and the log. All in local time,
// formatted in Finnish.

export const LOCALE = 'fi-FI'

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

// Monday 00:00 of the current week, as in Finland.
function startOfWeek(now) {
  const d = new Date(now)
  const daysSinceMonday = (d.getDay() + 6) % 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceMonday).getTime()
}

function startOfMonth(now) {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}

const countSince = (entries, start) => entries.filter((e) => e >= start).length

export function countThisWeek(entries, now = Date.now()) {
  return countSince(entries, startOfWeek(now))
}

export function countThisMonth(entries, now = Date.now()) {
  return countSince(entries, startOfMonth(now))
}

const capitalize = (text) => text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1)

function dayLabel(key, now) {
  if (key === dayKey(now)) return 'Tänään'
  if (key === previousDayKey(now)) return 'Eilen'
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  // Weekday and date are formatted apart: together ICU may switch the
  // weekday to another case ("keskiviikkona").
  const weekday = date.toLocaleDateString(LOCALE, { weekday: 'long' })
  const options = { day: 'numeric', month: 'long' }
  if (y !== new Date(now).getFullYear()) options.year = 'numeric'
  return capitalize(`${weekday} ${date.toLocaleDateString(LOCALE, options)}`)
}

// [{ key, label, entries }] with the newest day first and the newest entry
// first inside each day.
export function groupByDay(entries, now = Date.now()) {
  const groups = new Map()
  for (const timestamp of entries.toSorted((a, b) => b - a)) {
    const key = dayKey(timestamp)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(timestamp)
  }
  return [...groups].map(([key, list]) => ({ key, label: dayLabel(key, now), entries: list }))
}

// hh:mm. Built by hand because the Finnish locale writes 09.05.
export function formatTime(timestamp) {
  const d = new Date(timestamp)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
