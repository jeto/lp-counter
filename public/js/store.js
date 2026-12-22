// Counter data and its persistence. Every change function is pure: it returns
// a new state and leaves the input untouched.
//
// State shape:
//   { version: 1, counters: [{ id, name, color, entries: [timestamp, ...] }] }
// Entries are millisecond timestamps, kept in ascending order. color is a
// palette key; counters saved before colours existed get one on load.

import { dayKey } from './format.js'
import { PALETTE, isPaletteKey } from './palette.js'

export const STORAGE_KEY = 'lp-counter'
export const VERSION = 1

// A random v4 UUID. Browsers only offer randomUUID on https and localhost,
// so plain http (a LAN address while testing on a phone) builds one by hand.
export function newId(source = globalThis.crypto) {
  if (source.randomUUID) return source.randomUUID()
  const bytes = source.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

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

// The first palette colour no counter uses yet; when all are taken, cycle.
function nextColor(used, index) {
  return (PALETTE.find((c) => !used.has(c.key)) ?? PALETTE[index % PALETTE.length]).key
}

// Gives every counter without a known colour one, in order.
export function withColors(state) {
  const used = new Set(state.counters.map((c) => c.color).filter(isPaletteKey))
  if (used.size === state.counters.length) return state
  const counters = state.counters.map((c, i) => {
    if (isPaletteKey(c.color)) return c
    const color = nextColor(used, i)
    used.add(color)
    return { ...c, color }
  })
  return { ...state, counters }
}

export function createCounter(state, name, id = newId()) {
  assertValidName(state, name)
  const used = new Set(state.counters.map((c) => c.color))
  const color = nextColor(used, state.counters.length)
  return { ...state, counters: [...state.counters, { id, name: name.trim(), entries: [], color }] }
}

export function setCounterColor(state, id, color) {
  if (!isPaletteKey(color)) throw new Error(`Unknown colour: ${color}`)
  return updateCounter(state, id, (c) => ({ ...c, color }))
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
    if (isValidState(parsed)) return withColors(parsed)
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
      color: c.color,
      entries: c.entries.map((e) => new Date(e).toISOString()),
    })),
  }
}

export function exportFileName(now = Date.now()) {
  return `lp-laskuri-${dayKey(now)}.json`
}
