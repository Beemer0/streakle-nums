// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { db, resetPool, event, fight, pick } from './fixtures/fakePool'
import { renderPage, closePage, text, button, click, deferred } from './fixtures/page'

vi.mock('../supabase', async () => ({ supabase: (await import('./fixtures/fakePool')).supabase }))
vi.mock('../usePoolMemberships', () => ({ refreshPoolMemberships: () => {}, usePoolMemberships: () => ({ poolIds: [], error: null }) }))

const { default: Octagon } = await import('../Octagon.jsx')

const START = new Date('2026-03-08T03:00:00Z').getTime()
const MINUTE = 60000
const LIVE = event({ name: 'UFC 326', starts_at: '2026-03-08T03:00:00Z' })
const OLD = event({ id: 2, name: 'UFC 300', starts_at: '2024-04-14T02:00:00Z' })
const OLD_FIGHT = fight({ id: 20, event_id: 2, fighter_a: 'Pereira', fighter_b: 'Hill', winner: 'a', method: 'ko', end_round: 1 })
const PICKS = [pick(), pick({ user_id: 'u-ana', winner: 'b' }), pick({ user_id: 'u-ana', fight_id: 20, event_id: 2 })]
const pool = (over) => resetPool({ viewer: 'u-bo', events: [OLD, LIVE], fights: [OLD_FIGHT, fight()], picks: PICKS, ...over })

const pass = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const tick = { waitFor: () => pass(1) }
const open = () => renderPage(Octagon, tick)
// What was read since the last look, in no particular order: they go out together.
const reads = () => {
  const seen = db.requests.map(r => [r.table, ...r.filters.map(([column, value]) => `${column}=${value}`)].join(' ')).sort()
  db.requests = []
  return seen
}
const EVERYTHING = ['fight_picks', 'fights', 'get_pool_members', 'ufc_events']
const LIVE_EVENT = ['fight_picks event_id=1', 'fights event_id=1']

let hidden = false
async function setHidden(value) {
  hidden = value
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  await pass(1)
}

let logged
beforeEach(() => {
  hidden = false
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers()
  vi.setSystemTime(START + 10 * MINUTE)
})
afterEach(() => { closePage(); vi.useRealTimers(); vi.restoreAllMocks() })

describe('refreshing during an event', () => {
  it('reads just the live event every 60 s, and only its rows change', async () => {
    pool()
    await open()
    expect(reads()).toEqual(EVERYTHING)

    // The admin grades the fight; someone also touches last year's card.
    db.tables.fights = [{ ...OLD_FIGHT, fighter_a: 'Changed' }, { ...fight(), bout_order: 1, winner: 'draw' }, fight({ id: 11, bout_order: 2, fighter_a: 'Late', fighter_b: 'Addition' })]
    await pass(MINUTE)
    expect(reads()).toEqual(LIVE_EVENT)
    expect(text()).toContain('Draw')
    expect(text()).toContain('Late')

    await pass(MINUTE)
    expect(reads()).toEqual(LIVE_EVENT)
    await click([...document.querySelectorAll('[aria-label="Events"] button')][0], tick)
    expect(text()).toContain('Pereira')
    expect(text()).not.toContain('Changed')
  })

  it('stops once the last fight is graded', async () => {
    pool()
    await open()
    db.tables.fights = [OLD_FIGHT, fight({ winner: 'a', method: 'dec' })]
    await pass(MINUTE)
    reads()
    await pass(5 * MINUTE)
    expect(reads()).toEqual([])
    expect(text()).toContain('✓ Topuria') // and the page stays on the event
  })

  it('refreshes at once when the event starts with the page open', async () => {
    vi.setSystemTime(START - 5 * MINUTE)
    pool()
    await open()
    expect(reads()).toEqual(EVERYTHING)
    await pass(4 * MINUTE)
    expect(reads()).toEqual([]) // nothing to poll for yet
    await pass(MINUTE + 5000)
    expect(reads()).toEqual(LIVE_EVENT)
    await click(button('Everyone\'s picks: Topuria vs Pimblett'), tick)
    expect(text()).toMatch(/Ana.*Pimblett/)
  })

  it('is silent while the tab is hidden and refreshes as soon as it is back', async () => {
    pool()
    await open()
    reads()
    await setHidden(true)
    await pass(10 * MINUTE)
    expect(reads()).toEqual([])
    await setHidden(false)
    expect(reads()).toEqual(LIVE_EVENT)
    await pass(MINUTE)
    expect(reads()).toEqual(LIVE_EVENT)
  })

  it('never polls for guests or non-members', async () => {
    for (const viewer of [null, 'u-new']) {
      pool({ viewer })
      await open()
      reads()
      await pass(3 * MINUTE)
      await setHidden(true)
      await setHidden(false)
      expect(reads()).toEqual([])
      closePage()
    }
  })

  it('gives up on an event left ungraded for a week', async () => {
    vi.setSystemTime(START + 8 * 24 * 60 * MINUTE)
    pool()
    await open()
    reads()
    await pass(3 * MINUTE)
    expect(reads()).toEqual([])
  })

  it('keeps what is on screen when a refresh fails, and tries again a minute later', async () => {
    pool()
    await open()
    db.intercept = (r) => (r.table === 'fight_picks' ? { data: null, error: { message: 'offline' } } : undefined)
    db.tables.fights = [OLD_FIGHT, fight({ winner: 'nc' })]
    await pass(MINUTE)
    expect(text()).toContain('Topuria')
    expect(text()).not.toContain('No contest') // half a refresh isn't used
    expect(logged).toHaveBeenCalled()

    db.intercept = () => { throw new TypeError('Load failed') }
    await pass(MINUTE)
    expect(text()).toContain('Topuria')

    db.intercept = () => undefined
    await pass(MINUTE)
    expect(text()).toContain('No contest')
  })

  it('drops a refresh that a write overtook, so a grade never flickers back', async () => {
    pool({ viewer: 'u-ana' })
    await open()
    await click(button('Admin'), tick)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'select' && r.table === 'fights' ? slow.promise : undefined)
    await pass(MINUTE)
    db.intercept = () => undefined
    await click(button('Winner: Topuria'), tick)
    slow.resolve({ data: [fight()], error: null }) // read before the grade
    await pass(1)
    expect(button('Winner: Topuria').getAttribute('aria-pressed')).toBe('true')
  })
})

describe('coming back to the tab with no event on', () => {
  it('re-reads the pool, and a failure keeps the card on screen', async () => {
    vi.setSystemTime(START - 24 * 60 * MINUTE)
    pool({ fights: [OLD_FIGHT] })
    await open()
    reads()
    expect(text()).toContain('hasn\'t been announced')
    db.tables.fights = [OLD_FIGHT, fight()]
    await setHidden(true)
    await setHidden(false)
    expect(reads()).toEqual(EVERYTHING)
    expect(text()).toContain('Topuria')

    db.intercept = () => ({ data: null, error: { message: 'offline' } })
    await setHidden(true)
    await setHidden(false)
    expect(text()).toContain('Topuria')
    expect(text()).not.toContain('Couldn\'t load')
  })
})
