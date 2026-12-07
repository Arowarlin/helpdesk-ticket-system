import { describe, expect, it } from 'vitest'

import { formatMinutes, formatRemaining, initials } from '@/lib/format'

describe('formatMinutes', () => {
  it('formats minutes and hours', () => {
    expect(formatMinutes(45)).toBe('45m')
    expect(formatMinutes(90)).toBe('1h 30m')
    expect(formatMinutes(1440)).toBe('1d')
    expect(formatMinutes(1560)).toBe('1d 2h')
    expect(formatMinutes(null)).toBe('—')
  })
})

describe('formatRemaining', () => {
  it('marks overdue targets', () => {
    expect(formatRemaining(-90)).toBe('Overdue by 1h 30m')
    expect(formatRemaining(30)).toBe('30m left')
    expect(formatRemaining(null)).toBe('No SLA target')
  })
})

describe('initials', () => {
  it('uses at most two name parts', () => {
    expect(initials('Maya Chen')).toBe('MC')
    expect(initials('Avery')).toBe('A')
  })
})
