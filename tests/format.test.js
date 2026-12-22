import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey, countThisWeek, countThisMonth, groupByDay, formatTime } from '../public/js/format.js'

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

test('groupByDay groups by day, newest day and newest entry first', () => {
  const entries = [at(2026, 2, 1, 9), at(2026, 2, 9, 8), at(2026, 2, 10, 9), at(2026, 2, 10, 11), at(2026, 2, 9, 20)]
  const groups = groupByDay(entries, NOW)
  assert.deepEqual(
    groups.map((g) => [g.key, g.entries]),
    [
      ['2026-02-10', [at(2026, 2, 10, 11), at(2026, 2, 10, 9)]],
      ['2026-02-09', [at(2026, 2, 9, 20), at(2026, 2, 9, 8)]],
      ['2026-02-01', [at(2026, 2, 1, 9)]],
    ],
  )
  assert.equal(groups[0].label, 'Tänään')
  assert.equal(groups[1].label, 'Eilen')
  assert.equal(groups[2].label, 'Sunnuntai 1. helmikuuta')
})

test('groupByDay shows the year for days in an earlier year', () => {
  const groups = groupByDay([at(2025, 12, 24)], NOW)
  assert.equal(groups[0].label, 'Keskiviikko 24. joulukuuta 2025')
})

test('groupByDay labels yesterday correctly across a month boundary', () => {
  const groups = groupByDay([at(2026, 2, 28)], at(2026, 3, 1))
  assert.equal(groups[0].label, 'Eilen')
})

test('groupByDay returns no groups for no entries', () => {
  assert.deepEqual(groupByDay([], NOW), [])
})

test('formatTime shows hh:mm', () => {
  assert.equal(formatTime(at(2026, 2, 10, 9, 5)), '09:05')
  assert.equal(formatTime(at(2026, 2, 10, 23, 59)), '23:59')
  assert.equal(formatTime(at(2026, 2, 10, 0, 0)), '00:00')
})
