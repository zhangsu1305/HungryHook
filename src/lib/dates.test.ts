import { describe, expect, test } from 'bun:test'
import { isCalendarDate, addDays, adelaideTimeZoneLabel } from './dates'

describe('Adelaide date handling', () => {
  test('rejects malformed and impossible calendar dates', () => {
    for (const value of [
      null,
      undefined,
      2026,
      '2026-99-99',
      '2026-02-30',
      '2026-02-29',
      '2026-13-01',
      '2026-00-00',
      'not-a-date',
    ])
      expect(isCalendarDate(value)).toBe(false)
    for (const value of ['2026-12-06', '2024-02-29', '2026-07-01'])
      expect(isCalendarDate(value)).toBe(true)
  })
  test('moves calendar days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29')
  })
  test('labels daylight saving and standard time correctly', () => {
    expect(adelaideTimeZoneLabel('2026-12-06')).toBe('ACDT')
    expect(adelaideTimeZoneLabel('2026-07-01')).toBe('ACST')
  })
})
