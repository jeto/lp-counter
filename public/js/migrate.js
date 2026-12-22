// One-time move from the old storage format, where every localStorage key was
// a counter name holding a JSON array of timestamps.
import { STORAGE_KEY, VERSION, newId as randomId, save, withColors } from './store.js'

const isOwnKey = (key) => key === STORAGE_KEY || key.startsWith(`${STORAGE_KEY}:`)

function parseLegacyEntries(raw) {
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) && value.every(Number.isFinite) ? value : null
  } catch {
    return null
  }
}

// Keys from the old app, sorted the same way the old app sorted them.
// Other values on the same origin are ignored.
export function findLegacyCounters(storage) {
  const found = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key === null || isOwnKey(key)) continue
    const entries = parseLegacyEntries(storage.getItem(key))
    if (entries) found.push({ key, entries })
  }
  return found.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

// Returns null when the new format already exists. Otherwise builds, saves and
// returns the new state. Legacy keys are removed only after the saved copy has
// been read back and matches, so a failed write cannot lose data.
export function migrate(storage, newId = randomId) {
  if (storage.getItem(STORAGE_KEY) !== null) return null

  const legacy = findLegacyCounters(storage)
  const state = withColors({
    version: VERSION,
    counters: legacy.map(({ key, entries }) => ({
      id: newId(),
      name: key,
      entries: entries.toSorted((a, b) => a - b),
    })),
  })
  if (legacy.length === 0) return state

  save(storage, state)
  if (storage.getItem(STORAGE_KEY) !== JSON.stringify(state)) {
    throw new Error('Migration failed to verify the saved data; old data kept')
  }
  for (const { key } of legacy) storage.removeItem(key)
  return state
}
