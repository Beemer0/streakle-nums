import { describe, it, expect } from 'vitest'
import { defaultEvent, polledEvent, noteGraded, isGraded, gradedEvents, rankEvent } from './events'

const NOW = new Date('2026-03-10T12:00:00Z').getTime()
const HOUR = 3600000
const DAY = 24 * HOUR
const at = (offset) => new Date(NOW + offset).toISOString()
const ev = (id, offset) => ({ id, name: `UFC ${id}`, starts_at: at(offset) })
const open = (event_id, over) => ({ id: event_id * 10, event_id, scratched: false, winner: null, ...over })
const graded = (event_id, over) => open(event_id, { winner: 'a', ...over })

describe('defaultEvent', () => {
  const pick = (events, fights) => defaultEvent(events, fights, NOW)?.id ?? null
  const NEXT = ev(9, 3 * DAY)

  it.each([
    ['a started card with fights to grade', [ev(1, -HOUR), NEXT], [open(1)], 1],
    ['one with a single fight left', [ev(1, -HOUR), NEXT], [graded(1), open(1, { id: 11 })], 1],
    ['a started card whose fights aren\'t in yet', [ev(1, -HOUR), NEXT], [], 1],
    ['an ungraded card for a week', [ev(1, -7 * DAY + HOUR), NEXT], [open(1)], 1],
    ['the next card, once an ungraded one is a week old', [ev(1, -7 * DAY - HOUR), NEXT], [open(1)], 9],
    ['a graded card for 24 hours from its start', [ev(1, -23 * HOUR), NEXT], [graded(1)], 1],
    ['the next card after that', [ev(1, -25 * HOUR), NEXT], [graded(1)], 9],
    ['a card called off, treated as graded', [ev(1, -25 * HOUR), NEXT], [open(1, { scratched: true })], 9],
    ['the soonest of several upcoming cards', [ev(8, 9 * DAY), NEXT], [], 9],
    ['the latest card when nothing is coming', [ev(1, -40 * DAY), ev(2, -30 * DAY)], [graded(1), graded(2)], 2],
    ['the most recently started of two that qualify', [ev(1, -5 * DAY), ev(2, -HOUR), NEXT], [open(1), graded(2)], 2],
    ['the same whatever order they come in', [NEXT, ev(2, -HOUR), ev(1, -5 * DAY)], [open(1), open(2)], 2],
    ['a card starting this very minute', [ev(1, 0), NEXT], [open(1)], 1],
    ['nothing without events', [], [], null],
  ])('is %s', (_, events, fights, id) => {
    expect(pick(events, fights)).toBe(id)
  })
})

describe('polledEvent', () => {
  const MINUTE = 60000
  const polled = (events, fights, gradedAt = {}) => polledEvent(events, fights, gradedAt, NOW)?.id ?? null

  it('is the most recently started card that still has something to grade', () => {
    const events = [ev(1, -2 * DAY), ev(2, -HOUR), ev(3, HOUR)]
    expect(polled(events, [open(1), open(2)])).toBe(2)
    expect(polled(events, [open(1), graded(2)], { 2: NOW - HOUR })).toBe(1)
    expect(polled(events, [graded(1), graded(2)], { 1: NOW - HOUR, 2: NOW - HOUR })).toBeNull()
    expect(polled([ev(1, -8 * DAY)], [open(1)])).toBeNull()
    expect(polled([ev(3, HOUR)], [open(3)])).toBeNull()
  })

  it('stays on a card for half an hour after it was first seen graded, within a week of its start', () => {
    const seen = (ago) => ({ 1: NOW - ago })
    expect(polled([ev(1, -HOUR)], [graded(1)], seen(0))).toBe(1)
    expect(polled([ev(1, -3 * DAY)], [graded(1)], seen(29 * MINUTE))).toBe(1)
    expect(polled([ev(1, -3 * DAY)], [graded(1)], seen(31 * MINUTE))).toBeNull()
    expect(polled([ev(1, -8 * DAY)], [graded(1)], seen(0))).toBeNull()
  })
})

describe('noteGraded', () => {
  it('keeps the first time each card was seen graded, and forgets one that no longer is', () => {
    const events = [ev(1, -DAY), ev(2, -HOUR)]
    const first = noteGraded({}, events, [graded(1), open(2)], 100)
    expect(first).toEqual({ 1: 100 })
    const second = noteGraded(first, events, [graded(1, { winner: 'b' }), graded(2)], 200)
    expect(second).toEqual({ 1: 100, 2: 200 })
    expect(noteGraded(second, events, [open(1), graded(2)], 300)).toEqual({ 2: 200 })
  })
})

describe('grading', () => {
  it('is done when every fight has a result or is scratched, and there is a card at all', () => {
    expect(isGraded(ev(1, 0), [])).toBe(false)
    expect(isGraded(ev(1, 0), [open(2)])).toBe(false)
    expect(isGraded(ev(1, 0), [graded(1), open(1, { scratched: true })])).toBe(true)
    expect(isGraded(ev(1, 0), [graded(1), open(1)])).toBe(false)
  })

  it('counts a graded event for the belt only if a fight took place', () => {
    const events = [ev(1, -3 * DAY), ev(2, -2 * DAY), ev(3, -DAY)]
    const picks = [{ user_id: 'u', fight_id: 10, event_id: 1, winner: 'a', created_at: at(-4 * DAY) }]
    const out = gradedEvents(events, [graded(1), open(2, { scratched: true }), open(3)], picks)
    expect(out.map(e => [e.id, e.name, e.ranking.map(r => [r.user_id, r.total])])).toEqual([[1, 'UFC 1', [['u', 10]]]])
  })

  it('breaks a tie by whoever picked first, by their earliest pick', () => {
    const p = (user_id, fight_id, offset) => ({ user_id, fight_id, event_id: 1, winner: 'a', created_at: at(offset) })
    const picks = [p('late', 10, -2 * DAY), p('early', 11, -DAY), p('early', 10, -3 * DAY), p('late', 11, -DAY)]
    const { ranking, scores } = rankEvent(picks, [graded(1), graded(1, { id: 11 })])
    expect(ranking.map(r => r.user_id)).toEqual(['early', 'late'])
    expect(scores.late.total).toBe(20)
  })
})
