// Counter data and its persistence. Every change function is pure: it returns
// a new state and leaves the input untouched.
//
// State shape:
//   { version: 1, counters: [{ id, name, entries: [timestamp, ...] }] }
// Entries are millisecond timestamps, kept in ascending order.

import { dayKey } from './format.js'

export const STORAGE_KEY = 'lp-counter'
export const VERSION = 1

export function emptyState() {
  return { version: VERSION, counters: [] }
}

const sameName = (a, b) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

// Returns null when the name is fine, otherwise 'empty' or 'duplicate'.
// exceptId lets a counter keep its own name when it is renamed.
export function validateName(state, name, exceptId = null) {
  if (name.trim() === '') return 'empty'
  if (state.counters.some((c) => c.id !== exceptId && sameName(c.name, name))) return 'duplicate'
  return null
}

function assertValidName(state, name, exceptId) {
  const problem = validateName(state, name, exceptId)
  if (problem) throw new Error(`Invalid counter name: ${problem}`)
}

function updateCounter(state, id, change) {
  if (!state.counters.some((c) => c.id === id)) return state
  return { ...state, counters: state.counters.map((c) => (c.id === id ? change(c) : c)) }
}

function insertSorted(entries, timestamp) {
  const index = entries.findIndex((e) => e > timestamp)
  return index === -1 ? [...entries, timestamp] : entries.toSpliced(index, 0, timestamp)
}

export function createCounter(state, name, id = crypto.randomUUID()) {
  assertValidName(state, name)
  return { ...state, counters: [...state.counters, { id, name: name.trim(), entries: [] }] }
}

export function renameCounter(state, id, name) {
  assertValidName(state, name, id)
  return updateCounter(state, id, (c) => ({ ...c, name: name.trim() }))
}

export function removeCounter(state, id) {
  if (!state.counters.some((c) => c.id === id)) return state
  return { ...state, counters: state.counters.filter((c) => c.id !== id) }
}

// Puts a removed counter back at its old index (for Undo).
export function restoreCounter(state, counter, index) {
  if (state.counters.some((c) => c.id === counter.id)) return state
  const at = Math.min(Math.max(index, 0), state.counters.length)
  return { ...state, counters: state.counters.toSpliced(at, 0, counter) }
}

export function addEntry(state, id, timestamp = Date.now()) {
  return updateCounter(state, id, (c) => ({ ...c, entries: insertSorted(c.entries, timestamp) }))
}

export function removeEntry(state, id, timestamp) {
  return updateCounter(state, id, (c) => {
    const index = c.entries.indexOf(timestamp)
    return index === -1 ? c : { ...c, entries: c.entries.toSpliced(index, 1) }
  })
}

// Puts a removed entry back (for Undo).
export function restoreEntry(state, id, timestamp) {
  return addEntry(state, id, timestamp)
}

function isValidState(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    value.version === VERSION &&
    Array.isArray(value.counters) &&
    value.counters.every(
      (c) =>
        c !== null &&
        typeof c === 'object' &&
        typeof c.id === 'string' &&
        typeof c.name === 'string' &&
        Array.isArray(c.entries) &&
        c.entries.every(Number.isFinite),
    )
  )
}

// Returns the stored state, or null when nothing is stored yet.
// A stored value that cannot be read is copied to a backup key and an empty
// state is returned, so the data is never silently thrown away.
export function load(storage, now = Date.now) {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw)
    if (isValidState(parsed)) return parsed
  } catch {
    // fall through to the backup below
  }
  storage.setItem(`${STORAGE_KEY}:corrupt-${now()}`, raw)
  return emptyState()
}

export function save(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state))
}

// A backup file: every counter with its entries as ISO 8601 times, so the file
// is readable on its own. Ids are left out; they mean nothing outside the app.
export function toExport(state, now = Date.now()) {
  return {
    app: 'lp-counter',
    version: VERSION,
    exportedAt: new Date(now).toISOString(),
    counters: state.counters.map((c) => ({
      name: c.name,
      entries: c.entries.map((e) => new Date(e).toISOString()),
    })),
  }
}

export function exportFileName(now = Date.now()) {
  return `lp-laskuri-${dayKey(now)}.json`
}
