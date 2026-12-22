import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey, countToday, groupByDay, formatTime } from '../public/js/format.js'

// Local-time timestamps, so the tests pass in any time zone.
const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const NOW = at(2026, 2, 10, 15)

test('dayKey uses the local calendar day', () => {
  assert.equal(dayKey(at(2026, 2, 10, 0, 0)), '2026-02-10')
  assert.equal(dayKey(at(2026, 2, 10, 23, 59)), '2026-02-10')
  assert.equal(dayKey(at(2026, 12, 31, 23, 59)), '2026-12-31')
})

test('countToday counts only entries from the current local day', () => {
  const entries = [at(2026, 2, 9, 23, 59), at(2026, 2, 10, 0, 0), at(2026, 2, 10, 14)]
  assert.equal(countToday(entries, NOW), 2)
  assert.equal(countToday([], NOW), 0)
})

test('groupByDay groups by day, newest day and newest entry first', () => {
  const entries = [at(2026, 2, 1, 9), at(2026, 2, 9, 8), at(2026, 2, 10, 9), at(2026, 2, 10, 11), at(2026, 2, 9, 20)]
  const groups = groupByDay(entries, NOW, 'en-GB')
  assert.deepEqual(
    groups.map((g) => [g.key, g.entries]),
    [
      ['2026-02-10', [at(2026, 2, 10, 11), at(2026, 2, 10, 9)]],
      ['2026-02-09', [at(2026, 2, 9, 20), at(2026, 2, 9, 8)]],
      ['2026-02-01', [at(2026, 2, 1, 9)]],
    ],
  )
  assert.equal(groups[0].label, 'Today')
  assert.equal(groups[1].label, 'Yesterday')
  // ICU versions differ on the comma after the weekday.
  assert.match(groups[2].label, /^Sunday,? 1 February 2026$/)
})

test('groupByDay labels yesterday correctly across a month boundary', () => {
  const groups = groupByDay([at(2026, 2, 28)], at(2026, 3, 1), 'en-GB')
  assert.equal(groups[0].label, 'Yesterday')
})

test('groupByDay returns no groups for no entries', () => {
  assert.deepEqual(groupByDay([], NOW), [])
})

test('formatTime shows hours and minutes', () => {
  assert.equal(formatTime(at(2026, 2, 10, 9, 5), 'en-GB'), '09:05')
})
