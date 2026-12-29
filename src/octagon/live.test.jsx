// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { db, resetPool, sent, storedPick, event, fight, pick } from './fixtures/fakePool'
import { renderPage, closePage, text, button, group, click, deferred } from './fixtures/page'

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

  it.each([
    ['during the night', 10 * MINUTE],
    ['days later', 30 * 60 * MINUTE],
  ])('goes on for a while after the last fight is graded %s, then stops', async (_, sinceStart) => {
    vi.setSystemTime(START + sinceStart)
    pool()
    await open()
    // The admin taps the winner, then the method and round, then sees a slip.
    db.tables.fights = [OLD_FIGHT, fight({ winner: 'a' })]
    await pass(MINUTE)
    expect(text()).toContain('✓ Topuria')
    expect(text()).not.toContain('KO/TKO')
    db.tables.fights = [OLD_FIGHT, fight({ winner: 'a', method: 'ko', end_round: 2 })]
    await pass(MINUTE)
    expect(text()).toContain('✓ Topuria · KO/TKO · R2')
    await pass(15 * MINUTE)
    db.tables.fights = [OLD_FIGHT, fight({ winner: 'b', method: 'ko', end_round: 2 })]
    await pass(MINUTE)
    expect(text()).toContain('✓ Pimblett · KO/TKO · R2')

    await pass(20 * MINUTE)
    reads()
    await pass(60 * MINUTE)
    expect(reads()).toEqual([])
    expect(text()).toContain('✓ Pimblett') // and the page stays on the event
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

  it('is silent while the tab is hidden, and re-reads the whole pool as soon as it is back', async () => {
    pool()
    await open()
    reads()
    await setHidden(true)
    await pass(10 * MINUTE)
    expect(reads()).toEqual([])

    // Meanwhile: the next event, and a new member.
    db.tables.ufc_events = [OLD, LIVE, event({ id: 3, name: 'UFC 327', starts_at: '2026-04-11T03:00:00Z' })]
    db.members = [...db.members, 'u-new']
    await setHidden(false)
    expect(reads()).toEqual(EVERYTHING)
    expect(text()).toContain('UFC 327')
    await click(button('Everyone\'s picks: Topuria vs Pimblett'), tick)
    expect(text()).toContain('Neo')
    await pass(MINUTE)
    expect(reads()).toEqual(LIVE_EVENT)
  })

  it('hears on the way back that the start was moved', async () => {
    vi.setSystemTime(START - 5 * MINUTE)
    pool()
    await open()
    reads()
    await setHidden(true)
    await pass(10 * MINUTE)
    db.tables.ufc_events = [OLD, { ...LIVE, starts_at: '2026-03-08T04:00:00Z' }]
    await setHidden(false)
    expect(reads()).toEqual(EVERYTHING) // once, though the event also seemed to have started
    expect(text()).toContain('Picks lock at the event start')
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

// Before the event nothing is polled, so a read thrown away because a pick was
// being saved has to be made again.
describe('a re-read that a save overlaps', () => {
  const later = (ms) => new Promise(resolve => setTimeout(resolve, ms, undefined))
  const fighter = (label, name) => [...group(label).querySelectorAll('.oc-fbtn')].find(b => b.textContent.startsWith(name))
  const MAIN = 'Main event: Topuria vs Pimblett'
  const SECOND = 'Co-main event: Jones vs Aspinall'
  const CARD = [fight(), fight({ id: 11, bout_order: 2, fighter_a: 'Jones', fighter_b: 'Aspinall' })]
  const pickReads = () => sent('fight_picks', 'select').length

  beforeEach(async () => {
    vi.setSystemTime(START - 24 * 60 * MINUTE)
    pool({ fights: [OLD_FIGHT, ...CARD], picks: [] })
    await open()
    db.intercept = (r) => later(r.op === 'upsert' ? 300 : 50)
    db.requests = []
  })

  it('is made again after a refused pick, once the last save is done', async () => {
    db.tables.fights = [OLD_FIGHT, { ...CARD[0], scratched: true }, CARD[1]]
    await click(fighter(MAIN, 'Topuria'), { waitFor: () => pass(100) })
    await click(fighter(SECOND, 'Jones'), { waitFor: () => pass(1000) })
    expect(storedPick(10)).toBeUndefined()
    expect(storedPick(11)).toMatchObject({ winner: 'a' })
    expect(text()).toContain('SCRATCHED')
    expect(fighter(SECOND, 'Jones').getAttribute('aria-pressed')).toBe('true')

    // And that is the end of it.
    expect(pickReads()).toBeLessThanOrEqual(2)
    db.requests = []
    await pass(60 * MINUTE)
    expect(reads()).toEqual([])
  })

  it('is made again when a pick was tapped while the tab was catching up', async () => {
    db.tables.fights = [OLD_FIGHT, ...CARD, fight({ id: 12, bout_order: 3, fighter_a: 'Late', fighter_b: 'Addition' })]
    await setHidden(true)
    await setHidden(false)
    await click(fighter(MAIN, 'Topuria'), { waitFor: () => pass(1000) })
    expect(text()).toContain('Late')
    expect(fighter(MAIN, 'Topuria').getAttribute('aria-pressed')).toBe('true')
    expect(pickReads()).toBe(2)
  })
})
