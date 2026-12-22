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

// "Tänään", "Eilen", otherwise "Ma 22.12." (year added for other years).
export function entryDayLabel(timestamp, now = Date.now()) {
  const key = dayKey(timestamp)
  if (key === dayKey(now)) return 'Tänään'
  if (key === previousDayKey(now)) return 'Eilen'
  const d = new Date(timestamp)
  const weekday = d.toLocaleDateString(LOCALE, { weekday: 'short' })
  const year = d.getFullYear() === new Date(now).getFullYear() ? '' : d.getFullYear()
  return capitalize(`${weekday} ${d.getDate()}.${d.getMonth() + 1}.${year}`)
}

function monthLabel(year, monthIndex, now) {
  const month = capitalize(new Date(year, monthIndex, 1).toLocaleDateString(LOCALE, { month: 'long' }))
  return year === new Date(now).getFullYear() ? month : `${month} ${year}`
}

// [{ key, label, entries }] with the newest month first and the newest entry
// first inside each month.
export function groupByMonth(entries, now = Date.now()) {
  const groups = new Map()
  for (const timestamp of entries.toSorted((a, b) => b - a)) {
    const d = new Date(timestamp)
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
    if (!groups.has(key)) groups.set(key, { key, label: monthLabel(d.getFullYear(), d.getMonth(), now), entries: [] })
    groups.get(key).entries.push(timestamp)
  }
  return [...groups.values()]
}

// hh:mm. Built by hand because the Finnish locale writes 09.05.
export function formatTime(timestamp) {
  const d = new Date(timestamp)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
