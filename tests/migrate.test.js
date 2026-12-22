import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findLegacyCounters, migrate } from '../public/js/migrate.js'
import { STORAGE_KEY, load } from '../public/js/store.js'
import { FakeStorage } from './fake-storage.js'

const ids = () => {
  let n = 0
  return () => `id-${++n}`
}

test('findLegacyCounters takes only keys holding an array of numbers', () => {
  const storage = new FakeStorage({
    Pulla: '[1700000000000,1700000001000]',
    Empty: '[]',
    theme: 'dark',
    jsonObject: '{"a":1}',
    mixedArray: '[1,"x"]',
    number: '42',
    brokenJson: '[1,',
    nullValue: 'null',
    [`${STORAGE_KEY}:corrupt-1`]: '[1]',
  })
  assert.deepEqual(findLegacyCounters(storage), [
    { key: 'Empty', entries: [] },
    { key: 'Pulla', entries: [1700000000000, 1700000001000] },
  ])
})

test('migrate builds the new state in the old alphabetical order and removes only legacy keys', () => {
  const storage = new FakeStorage({
    Skiing: '[30,10,20]',
    theme: 'dark',
    Laskiaispulla: '[5]',
    'Bad "name" <b>': '[]',
  })
  const state = migrate(storage, ids())

  assert.deepEqual(state, {
    version: 1,
    counters: [
      { id: 'id-1', name: 'Bad "name" <b>', entries: [], color: 'terracotta' },
      { id: 'id-2', name: 'Laskiaispulla', entries: [5], color: 'blue' },
      { id: 'id-3', name: 'Skiing', entries: [10, 20, 30], color: 'green' },
    ],
  })
  assert.deepEqual(load(storage), state)
  assert.deepEqual(storage.keys().sort(), [STORAGE_KEY, 'theme'])
})

test('migrate keeps names that differ only by case as separate counters', () => {
  const storage = new FakeStorage({ pulla: '[1]', Pulla: '[2]' })
  const state = migrate(storage, ids())
  assert.deepEqual(state.counters.map((c) => [c.name, c.entries]), [
    ['Pulla', [2]],
    ['pulla', [1]],
  ])
})

test('migrate keeps duplicate timestamps so counts do not change', () => {
  const state = migrate(new FakeStorage({ A: '[1,1,2]' }), ids())
  assert.deepEqual(state.counters[0].entries, [1, 1, 2])
})

test('migrate with no legacy keys returns an empty state and writes nothing', () => {
  const storage = new FakeStorage({ theme: 'dark' })
  assert.deepEqual(migrate(storage, ids()), { version: 1, counters: [] })
  assert.deepEqual(storage.keys(), ['theme'])
})

test('migrate leaves legacy keys in place when the saved copy does not read back', () => {
  const storage = new FakeStorage({ A: '[1]' })
  storage.setItem = function (key, value) {
    // Simulate a write that is silently lost.
    if (key !== STORAGE_KEY) this.map.set(key, String(value))
  }
  assert.throws(() => migrate(storage, ids()), /verify/)
  assert.equal(storage.getItem('A'), '[1]')
})

test('migrate leaves legacy keys in place when saving throws', () => {
  const storage = new FakeStorage({ A: '[1]' })
  storage.setItem = () => {
    throw new Error('QuotaExceededError')
  }
  assert.throws(() => migrate(storage, ids()), /Quota/)
  assert.equal(storage.getItem('A'), '[1]')
})

test('migrate does nothing when the new-format key already exists', () => {
  const existing = JSON.stringify({ version: 1, counters: [{ id: 'x', name: 'X', entries: [9] }] })
  const storage = new FakeStorage({ [STORAGE_KEY]: existing, Old: '[1]' })
  assert.equal(migrate(storage, ids()), null)
  assert.equal(storage.getItem(STORAGE_KEY), existing)
  assert.equal(storage.getItem('Old'), '[1]')
})
