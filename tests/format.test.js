import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey, countThisWeek, countThisMonth, groupByMonth, entryDayLabel, formatTime } from '../public/js/format.js'

// Local-time timestamps, so the tests pass in any time zone.
const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime()
// Tuesday 10 February 2026
const NOW = at(2026, 2, 10, 15)

test('dayKey uses the local calendar day', () => {
  assert.equal(dayKey(at(2026, 2, 10, 0, 0)), '2026-02-10')
  assert.equal(dayKey(at(2026, 2, 10, 23, 59)), '2026-02-10')
  assert.equal(dayKey(at(2026, 12, 31, 23, 59)), '2026-12-31')
})

test('countThisWeek counts from Monday 00:00 local time', () => {
  const entries = [at(2026, 2, 8, 23, 59), at(2026, 2, 9, 0, 0), at(2026, 2, 10, 14)]
  assert.equal(countThisWeek(entries, NOW), 2)
  assert.equal(countThisWeek([], NOW), 0)
})

test('countThisWeek on a Sunday still counts from the Monday before', () => {
  const sunday = at(2026, 2, 15, 20)
  assert.equal(countThisWeek([at(2026, 2, 8, 12), at(2026, 2, 9, 1), at(2026, 2, 15, 9)], sunday), 2)
})

test('countThisMonth counts from the first day of the month', () => {
  const entries = [at(2026, 1, 31, 23, 59), at(2026, 2, 1, 0, 0), at(2026, 2, 10, 14)]
  assert.equal(countThisMonth(entries, NOW), 2)
})

test('groupByMonth groups by month, newest month and newest entry first', () => {
  const entries = [at(2026, 1, 31, 9), at(2026, 2, 9, 8), at(2026, 2, 10, 9), at(2025, 12, 24)]
  const groups = groupByMonth(entries, NOW)
  assert.deepEqual(
    groups.map((g) => [g.key, g.label, g.entries]),
    [
      ['2026-02', 'Helmikuu', [at(2026, 2, 10, 9), at(2026, 2, 9, 8)]],
      ['2026-01', 'Tammikuu', [at(2026, 1, 31, 9)]],
      ['2025-12', 'Joulukuu 2025', [at(2025, 12, 24)]],
    ],
  )
})

test('groupByMonth returns no groups for no entries', () => {
  assert.deepEqual(groupByMonth([], NOW), [])
})

test('entryDayLabel names today and yesterday', () => {
  assert.equal(entryDayLabel(at(2026, 2, 10, 0, 1), NOW), 'Tänään')
  assert.equal(entryDayLabel(at(2026, 2, 9, 23, 59), NOW), 'Eilen')
  assert.equal(entryDayLabel(at(2026, 2, 28), at(2026, 3, 1)), 'Eilen')
})

test('entryDayLabel shows a short weekday and date, with the year only for other years', () => {
  assert.equal(entryDayLabel(at(2026, 2, 1), NOW), 'Su 1.2.')
  assert.equal(entryDayLabel(at(2025, 12, 24), NOW), 'Ke 24.12.2025')
})

test('formatTime shows hh:mm', () => {
  assert.equal(formatTime(at(2026, 2, 10, 9, 5)), '09:05')
  assert.equal(formatTime(at(2026, 2, 10, 23, 59)), '23:59')
  assert.equal(formatTime(at(2026, 2, 10, 0, 0)), '00:00')
})
