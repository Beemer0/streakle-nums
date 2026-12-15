import { describe, it, expect } from 'vitest'
import { streakStatus } from './streak'

// Results as game_results rows: won days, a lost day, in any order.
const won = (...dates) => dates.map(puzzle_date => ({ puzzle_date, completed: true }))
const lost = (...dates) => dates.map(puzzle_date => ({ puzzle_date, completed: false }))

const TODAY = '2026-10-23'

describe('streakStatus', () => {
  it('is 0, not at risk, with no results', () => {
    expect(streakStatus([], TODAY)).toEqual({ streak: 0, atRisk: false })
  })

  it('counts a run ending today once today is won', () => {
    expect(streakStatus(won('2026-10-21', '2026-10-22', '2026-10-23'), TODAY)).toEqual({ streak: 3, atRisk: false })
    expect(streakStatus(won('2026-10-23'), TODAY)).toEqual({ streak: 1, atRisk: false })
  })

  it("keeps yesterday's run alive, at risk, while today has no result", () => {
    expect(streakStatus(won('2026-10-20', '2026-10-21', '2026-10-22'), TODAY)).toEqual({ streak: 3, atRisk: true })
  })

  it('ends the streak when today is lost', () => {
    expect(streakStatus([...won('2026-10-21', '2026-10-22'), ...lost('2026-10-23')], TODAY)).toEqual({ streak: 0, atRisk: false })
  })

  it('is over once a whole day has been missed or lost', () => {
    expect(streakStatus(won('2026-10-20', '2026-10-21'), TODAY)).toEqual({ streak: 0, atRisk: false })
    expect(streakStatus([...won('2026-10-21'), ...lost('2026-10-22')], TODAY)).toEqual({ streak: 0, atRisk: false })
  })

  it('stops at the first gap', () => {
    expect(streakStatus(won('2026-10-18', '2026-10-19', '2026-10-21', '2026-10-22', '2026-10-23'), TODAY))
      .toEqual({ streak: 3, atRisk: false })
    expect(streakStatus(won('2026-10-18', '2026-10-19', '2026-10-21', '2026-10-22'), TODAY))
      .toEqual({ streak: 2, atRisk: true })
  })

  it('runs across month and year ends, leap days included', () => {
    expect(streakStatus(won('2026-12-30', '2026-12-31', '2027-01-01'), '2027-01-01')).toEqual({ streak: 3, atRisk: false })
    expect(streakStatus(won('2026-12-30', '2026-12-31'), '2027-01-01')).toEqual({ streak: 2, atRisk: true })
    expect(streakStatus(won('2026-02-27', '2026-02-28'), '2026-03-01')).toEqual({ streak: 2, atRisk: true })
    expect(streakStatus(won('2028-02-28', '2028-02-29', '2028-03-01'), '2028-03-01')).toEqual({ streak: 3, atRisk: false })
    expect(streakStatus(won('2026-09-30', '2026-10-01'), '2026-10-01')).toEqual({ streak: 2, atRisk: false })
  })

  it('counts each calendar day once across a clock change', () => {
    // Daylight saving ends on 2026-11-01 in North America, 2026-10-25 in Europe.
    const days = ['2026-10-24', '2026-10-25', '2026-10-26', '2026-10-31', '2026-11-01', '2026-11-02']
    expect(streakStatus(won(...days.slice(0, 3)), '2026-10-26')).toEqual({ streak: 3, atRisk: false })
    expect(streakStatus(won(...days.slice(3)), '2026-11-02')).toEqual({ streak: 3, atRisk: false })
  })

  it('ignores order, duplicates, days after today and rows with no outcome', () => {
    const rows = [
      ...won('2026-10-22', '2026-10-21', '2026-10-22', '2026-10-24'),
      { puzzle_date: '2026-10-23', completed: null },
    ]
    expect(streakStatus(rows, TODAY)).toEqual({ streak: 2, atRisk: true })
  })
})
