import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  STORAGE_KEY,
  emptyState,
  validateName,
  createCounter,
  renameCounter,
  removeCounter,
  restoreCounter,
  addEntry,
  removeEntry,
  restoreEntry,
  setCounterColor,
  load,
  save,
  toExport,
  exportFileName,
  newId,
} from '../public/js/store.js'
import { FakeStorage } from './fake-storage.js'

const withCounters = (...counters) => ({ version: 1, counters })
const counter = (id, name, entries = [], color = 'terracotta') => ({ id, name, entries, color })

test('emptyState has version 1 and no counters', () => {
  assert.deepEqual(emptyState(), { version: 1, counters: [] })
})

test('validateName rejects empty and whitespace names', () => {
  assert.equal(validateName(emptyState(), ''), 'empty')
  assert.equal(validateName(emptyState(), '   '), 'empty')
})

test('validateName rejects duplicates ignoring case and surrounding space', () => {
  const state = withCounters(counter('a', 'Pulla'))
  assert.equal(validateName(state, ' pulla '), 'duplicate')
  assert.equal(validateName(state, 'Pulla 2'), null)
})

test('validateName allows keeping the same name when renaming', () => {
  const state = withCounters(counter('a', 'Pulla'))
  assert.equal(validateName(state, 'PULLA', 'a'), null)
})

test('createCounter appends a trimmed counter with the given id', () => {
  const state = withCounters(counter('a', 'B'))
  const next = createCounter(state, '  <b>"x"</b> 🍩 ', 'new-id')
  assert.deepEqual(next.counters, [counter('a', 'B'), counter('new-id', '<b>"x"</b> 🍩', [], 'blue')])
  assert.equal(state.counters.length, 1, 'input state is not mutated')
})

test('createCounter generates an id when none is given', () => {
  const next = createCounter(emptyState(), 'X')
  assert.match(next.counters[0].id, /^[0-9a-f-]{36}$/)
})

test('createCounter picks the first colour no other counter uses', () => {
  const state = withCounters(counter('a', 'A', [], 'terracotta'), counter('b', 'B', [], 'green'))
  assert.equal(createCounter(state, 'C', 'c').counters[2].color, 'blue')
})

test('createCounter cycles through the palette when every colour is taken', () => {
  let state = emptyState()
  for (let i = 0; i < 8; i++) state = createCounter(state, `N${i}`, `id${i}`)
  assert.equal(new Set(state.counters.map((c) => c.color)).size, 8)
  assert.equal(createCounter(state, 'N8', 'id8').counters[8].color, 'terracotta')
  assert.equal(createCounter(createCounter(state, 'N8', 'id8'), 'N9', 'id9').counters[9].color, 'blue')
})

test('setCounterColor changes one counter and rejects unknown colours', () => {
  const state = withCounters(counter('a', 'A'), counter('b', 'B'))
  const next = setCounterColor(state, 'b', 'rose')
  assert.deepEqual(next.counters.map((c) => c.color), ['terracotta', 'rose'])
  assert.equal(state.counters[1].color, 'terracotta')
  assert.throws(() => setCounterColor(state, 'a', 'neon'), /colour/)
  assert.deepEqual(setCounterColor(state, 'zzz', 'rose'), state)
})

test('createCounter throws on an invalid name', () => {
  const state = withCounters(counter('a', 'X'))
  assert.throws(() => createCounter(state, 'x'), /duplicate/)
  assert.throws(() => createCounter(state, ' '), /empty/)
})

test('renameCounter changes the name and keeps entries and position', () => {
  const state = withCounters(counter('a', 'A', [1]), counter('b', 'B', [2]))
  const next = renameCounter(state, 'a', ' Z ')
  assert.deepEqual(next.counters, [counter('a', 'Z', [1]), counter('b', 'B', [2])])
  assert.equal(state.counters[0].name, 'A')
})

test('renameCounter throws on a duplicate name', () => {
  const state = withCounters(counter('a', 'A'), counter('b', 'B'))
  assert.throws(() => renameCounter(state, 'a', 'b'), /duplicate/)
})

test('removeCounter and restoreCounter round-trip to the original position', () => {
  const state = withCounters(counter('a', 'A'), counter('b', 'B', [5]), counter('c', 'C'))
  const removed = state.counters[1]
  const next = removeCounter(state, 'b')
  assert.deepEqual(next.counters.map((c) => c.id), ['a', 'c'])
  assert.deepEqual(restoreCounter(next, removed, 1), state)
})

test('restoreCounter clamps the index and ignores an id that already exists', () => {
  const state = withCounters(counter('a', 'A'))
  assert.deepEqual(restoreCounter(state, counter('b', 'B'), 9).counters.map((c) => c.id), ['a', 'b'])
  assert.equal(restoreCounter(state, counter('a', 'A'), 0), state)
})

test('addEntry appends a timestamp to the right counter only', () => {
  const state = withCounters(counter('a', 'A', [1]), counter('b', 'B'))
  const next = addEntry(state, 'a', 10)
  assert.deepEqual(next.counters[0].entries, [1, 10])
  assert.deepEqual(next.counters[1].entries, [])
  assert.deepEqual(state.counters[0].entries, [1])
})

test('addEntry keeps entries sorted when the clock goes backwards', () => {
  const next = addEntry(withCounters(counter('a', 'A', [5, 10])), 'a', 7)
  assert.deepEqual(next.counters[0].entries, [5, 7, 10])
})

test('removeEntry removes a single matching timestamp', () => {
  const state = withCounters(counter('a', 'A', [1, 2, 2, 3]))
  assert.deepEqual(removeEntry(state, 'a', 2).counters[0].entries, [1, 2, 3])
  assert.deepEqual(removeEntry(state, 'a', 99).counters[0].entries, [1, 2, 2, 3])
})

test('restoreEntry puts the timestamp back in order', () => {
  const state = withCounters(counter('a', 'A', [1, 3]))
  assert.deepEqual(restoreEntry(state, 'a', 2).counters[0].entries, [1, 2, 3])
})

test('changes to an unknown counter id leave the state as is', () => {
  const state = withCounters(counter('a', 'A', [1]))
  assert.deepEqual(addEntry(state, 'zzz', 1), state)
  assert.deepEqual(removeEntry(state, 'zzz', 1), state)
  assert.deepEqual(removeCounter(state, 'zzz'), state)
})

test('load returns null when nothing is stored', () => {
  assert.equal(load(new FakeStorage()), null)
})

test('save then load round-trips the state', () => {
  const storage = new FakeStorage()
  const state = withCounters(counter('a', 'A', [1, 2]))
  save(storage, state)
  assert.deepEqual(load(storage), state)
  assert.deepEqual(storage.keys(), [STORAGE_KEY])
})

test('load gives counters without a known colour one, in order, without saving', () => {
  const raw = JSON.stringify({
    version: 1,
    counters: [
      { id: 'a', name: 'A', entries: [] },
      { id: 'b', name: 'B', entries: [], color: 'blue' },
      { id: 'c', name: 'C', entries: [], color: 'neon' },
    ],
  })
  const storage = new FakeStorage({ [STORAGE_KEY]: raw })
  assert.deepEqual(load(storage).counters.map((c) => c.color), ['terracotta', 'blue', 'green'])
  assert.equal(storage.getItem(STORAGE_KEY), raw)
})

for (const [label, raw] of [
  ['invalid JSON', '{not json'],
  ['an unknown version', JSON.stringify({ version: 2, counters: [] })],
  ['a counter without an id', JSON.stringify({ version: 1, counters: [{ name: 'A', entries: [] }] })],
  ['non-numeric entries', JSON.stringify({ version: 1, counters: [counter('a', 'A', ['x'])] })],
  ['a plain array', '[1,2,3]'],
]) {
  test(`load keeps a backup and starts empty on ${label}`, () => {
    const storage = new FakeStorage({ [STORAGE_KEY]: raw, other: 'keep' })
    assert.deepEqual(load(storage, () => 1234), emptyState())
    assert.equal(storage.getItem(`${STORAGE_KEY}:corrupt-1234`), raw)
    assert.equal(storage.getItem(STORAGE_KEY), raw, 'the original is not overwritten by load')
    assert.equal(storage.getItem('other'), 'keep')
  })
}

test('toExport lists every counter with readable timestamps', () => {
  const state = withCounters(counter('a', 'Pulla', [Date.UTC(2026, 1, 10, 9, 5)]), counter('b', 'Hiihto'))
  const exported = toExport(state, Date.UTC(2026, 11, 23, 12))
  assert.deepEqual(exported, {
    app: 'lp-counter',
    version: 1,
    exportedAt: '2026-12-23T12:00:00.000Z',
    counters: [
      { name: 'Pulla', color: 'terracotta', entries: ['2026-02-10T09:05:00.000Z'] },
      { name: 'Hiihto', color: 'terracotta', entries: [] },
    ],
  })
})

test('exportFileName uses the local date', () => {
  assert.equal(exportFileName(new Date(2026, 11, 3, 23, 59).getTime()), 'lp-laskuri-2026-12-03.json')
})

test('newId falls back to getRandomValues where randomUUID is missing', () => {
  // Browsers leave out randomUUID on plain http, for example a LAN address.
  const id = newId({ getRandomValues: (bytes) => bytes.fill(0xab) })
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.match(newId(), /^[0-9a-f-]{36}$/)
})
