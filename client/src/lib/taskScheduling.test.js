import test from 'node:test'
import assert from 'node:assert/strict'
import { nextOccurrenceDate } from './taskScheduling.js'

test('daily and weekly tasks get the next calendar date', () => {
  assert.equal(nextOccurrenceDate('2026-12-17', 'Daily', new Date('2026-12-17T08:00:00')), '2026-12-18')
  assert.equal(nextOccurrenceDate('2026-12-17', 'Weekly', new Date('2026-12-17T08:00:00')), '2026-12-24')
})

test('monthly recurrence clamps end-of-month dates safely', () => {
  assert.equal(nextOccurrenceDate('2026-01-31', 'Monthly', new Date('2026-01-15T08:00:00')), '2026-02-28')
  assert.equal(nextOccurrenceDate('2024-01-31', 'Monthly', new Date('2024-01-15T08:00:00')), '2024-02-29')
})

test('non-recurring and unknown frequencies do not create a next date', () => {
  assert.equal(nextOccurrenceDate('2026-12-17', 'Does not repeat', new Date('2026-12-17T08:00:00')), null)
  assert.equal(nextOccurrenceDate('2026-12-17', 'Yearly', new Date('2026-12-17T08:00:00')), null)
})


test('overdue recurring tasks skip missed dates and schedule the next future occurrence', () => {
  assert.equal(nextOccurrenceDate('2026-12-10', 'Daily', new Date('2026-12-17T08:00:00')), '2026-12-18')
  assert.equal(nextOccurrenceDate('2026-12-01', 'Weekly', new Date('2026-12-17T08:00:00')), '2026-12-22')
})

test('monthly recurrence preserves the original day after a short month', () => {
  assert.equal(nextOccurrenceDate('2026-01-31', 'Monthly', new Date('2026-02-28T08:00:00'), 31), '2026-03-31')
})
