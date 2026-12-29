import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { slotHoldsLaterDay, storedCheckpoint, storedElsewhere } from './checkpointSlot'

const slot = new Map()
vi.stubGlobal('localStorage', { getItem: (k) => slot.get(k) ?? null })
const store = (value) => slot.set('streakle-test', typeof value === 'string' ? value : JSON.stringify(value))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 22, 0, 5))
  slot.clear()
})
afterEach(() => { vi.useRealTimers() })

it("blocks a write for an earlier day over today's board", () => {
  store({ v: 1, date: '2026-10-22' })
  expect(slotHoldsLaterDay('streakle-test', '2026-10-21')).toBe(true)
})

it('allows a write for the same or a later day', () => {
  store({ v: 1, date: '2026-10-21' })
  expect(slotHoldsLaterDay('streakle-test', '2026-10-21')).toBe(false)
  expect(slotHoldsLaterDay('streakle-test', '2026-10-22')).toBe(false)
})

it('never lets a slot dated past the real today block a write', () => {
  store({ v: 1, date: '2026-10-23' })
  expect(slotHoldsLaterDay('streakle-test', '2026-10-22')).toBe(false)
})

it('never lets an empty or unreadable slot block a write', () => {
  expect(slotHoldsLaterDay('streakle-test', '2026-10-21')).toBe(false)
  store('{not json')
  expect(slotHoldsLaterDay('streakle-test', '2026-10-21')).toBe(false)
  store({ date: 20261022 })
  expect(slotHoldsLaterDay('streakle-test', '2026-10-21')).toBe(false)
})

it('returns what another tab has stored since this one last read or wrote the slot', () => {
  store('theirs')
  expect(storedElsewhere('streakle-test', ['read', 'written'])).toBe('theirs')
  expect(storedElsewhere('streakle-test', [null, undefined])).toBe('theirs')
})

it('finds nothing from elsewhere in text this tab read or wrote, or in an empty slot', () => {
  expect(storedElsewhere('streakle-test', ['read', 'written'])).toBe(null)
  store('read')
  expect(storedElsewhere('streakle-test', ['read', 'written'])).toBe(null)
  store('written')
  expect(storedElsewhere('streakle-test', ['read', 'written'])).toBe(null)
})

it('reads a blocked storage as an empty slot', () => {
  vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked') } })
  expect(storedCheckpoint('streakle-test')).toBe(null)
  expect(storedElsewhere('streakle-test', [])).toBe(null)
})
