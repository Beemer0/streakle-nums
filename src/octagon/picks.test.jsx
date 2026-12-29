// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { db, resetPool, sent, storedPick, event, fight, pick } from './fixtures/fakePool'
import { renderPage, closePage, text, button, group, isPressed, flash, click, settle, deferred } from './fixtures/page'

vi.mock('../supabase', async () => ({ supabase: (await import('./fixtures/fakePool')).supabase }))
vi.mock('../usePoolMemberships', () => ({ refreshPoolMemberships: () => {}, usePoolMemberships: () => ({ poolIds: [], error: null }) }))

const { default: Octagon } = await import('../Octagon.jsx')

const DOWN = { data: null, error: { message: 'Failed to fetch' } }
const MAIN = fight()
const CO_MAIN = fight({ id: 11, bout_order: 2, fighter_a: 'Aspinall', fighter_b: 'Gane', favorite: null, rounds: 3 })
const pool = (over) => resetPool({ viewer: 'u-bo', events: [event()], fights: [MAIN, CO_MAIN], ...over })

const mainCard = () => group('Main event: Topuria vs Pimblett')
const coMain = () => group('Co-main event: Aspinall vs Gane')
const fighter = (card, name) => [...card.querySelectorAll('button.oc-fbtn')].find(b => b.firstElementChild.textContent === name)
const LOCK = 'Lock of the Night ×2'
const FREE = 'Free your Lock of the Night'
const hasLock = (card) => isPressed(button(LOCK, card))
const writes = () => db.requests.filter(r => r.op !== 'select' && r.op !== 'rpc')
// Taps with no wait for the network, as a quick player does.
const tap = (el) => act(async () => { el.click() })

beforeEach(() => pool())
afterEach(closePage)

describe('picking', () => {
  it('saves each choice, and choosing it again clears a bonus but never the winner', async () => {
    await renderPage(Octagon)
    await click(fighter(mainCard(), 'Pimblett'))
    await click(button('Submission', mainCard()))
    await click(button('R4', mainCard()))
    expect(storedPick(10)).toMatchObject({ winner: 'b', method: 'sub', round: 4, is_lock: false })
    // event_id, created_at and updated_at are the server's to set.
    expect(Object.keys(writes()[0].row).sort()).toEqual(['fight_id', 'is_lock', 'method', 'round', 'user_id', 'winner'])

    // A decision has no round to call.
    await click(button('Decision', mainCard()))
    expect(storedPick(10)).toMatchObject({ method: 'dec', round: null })
    expect(button('R4', mainCard())).toBeUndefined()

    await click(button('Decision', mainCard()))
    expect(storedPick(10)).toMatchObject({ winner: 'b', method: null })

    await click(button('KO/TKO', mainCard()))
    await click(button('R1', mainCard()))
    await click(button('R1', mainCard()))
    expect(storedPick(10)).toMatchObject({ method: 'ko', round: null })

    const before = writes().length
    await click(fighter(mainCard(), 'Pimblett'))
    expect(writes()).toHaveLength(before)
    expect(text()).toContain('You\'ve picked 1 of 2 fights')
  })

  it('rolls back only the pick that failed', async () => {
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'upsert' && r.row.fight_id === 10 ? slow.promise : undefined)
    await tap(fighter(mainCard(), 'Topuria'))
    await tap(fighter(coMain(), 'Gane'))
    slow.resolve(DOWN)
    await settle()
    expect(isPressed(fighter(mainCard(), 'Topuria'))).toBe(false)
    expect(isPressed(fighter(coMain(), 'Gane'))).toBe(true)
    expect(storedPick(11)).toMatchObject({ winner: 'b' })
    expect(flash()).toBe('Could not save — the event may have started')
  })

  it('never leaves an unsaved pick on screen when two quick taps on a fight both fail', async () => {
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'upsert' ? slow.promise : undefined)
    await tap(fighter(mainCard(), 'Topuria'))
    await tap(button('KO/TKO', mainCard()))
    slow.resolve(DOWN)
    await settle()
    expect(isPressed(fighter(mainCard(), 'Topuria'))).toBe(false)
    expect(button('KO/TKO', mainCard())).toBeUndefined()
    expect(storedPick(10)).toBeUndefined()
  })

  it('lets the next tap carry a change whose own save failed', async () => {
    await renderPage(Octagon)
    let failures = 1
    db.intercept = (r) => (r.op === 'upsert' && failures-- > 0 ? DOWN : undefined)
    await act(async () => { fighter(mainCard(), 'Topuria').click() })
    await click(fighter(mainCard(), 'Pimblett'))
    expect(storedPick(10)).toMatchObject({ winner: 'b' })
    expect(isPressed(fighter(mainCard(), 'Pimblett'))).toBe(true)
  })

  it('saves one fight\'s changes in order, without holding up another fight', async () => {
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'upsert' && r.row.fight_id === 10 && !r.row.method ? slow.promise : undefined)
    await tap(fighter(mainCard(), 'Topuria'))
    await tap(button('KO/TKO', mainCard()))
    await click(fighter(coMain(), 'Gane'))
    expect(writes().map(r => r.row.fight_id)).toEqual([10, 11])
    expect(storedPick(11)).toMatchObject({ winner: 'b' })

    db.intercept = () => undefined
    slow.resolve(undefined)
    await settle()
    expect(storedPick(10)).toMatchObject({ winner: 'a', method: 'ko' })
  })

  it('survives a save that throws', async () => {
    await renderPage(Octagon)
    db.intercept = (r) => { if (r.op === 'upsert') throw new TypeError('Load failed') }
    await click(fighter(mainCard(), 'Topuria'))
    expect(isPressed(fighter(mainCard(), 'Topuria'))).toBe(false)
    expect(flash()).toContain('Could not save')
  })

  it('looks at the card again after a failed save: the fight may be off', async () => {
    await renderPage(Octagon)
    db.tables.fights = [{ ...MAIN, scratched: true }, CO_MAIN]
    await click(fighter(mainCard(), 'Topuria'))
    expect(flash()).toContain('Could not save')
    expect(text()).toContain('Scratched from the card')
  })
})

describe('the Lock of the Night', () => {
  const both = [pick(), pick({ fight_id: 11 })]
  const lockedMain = [pick({ is_lock: true, method: 'ko' }), pick({ fight_id: 11 })]

  it('goes on, moves in one tap and comes off', async () => {
    pool({ picks: both })
    await renderPage(Octagon)
    expect(text()).toContain('Don\'t forget your ★ Lock')
    await click(button(LOCK, mainCard()))
    expect(storedPick(10).is_lock).toBe(true)
    expect(text()).not.toContain('Don\'t forget your ★ Lock')

    await click(button(LOCK, coMain()))
    expect([hasLock(mainCard()), hasLock(coMain())]).toEqual([false, true])
    expect([storedPick(10).is_lock, storedPick(11).is_lock]).toEqual([false, true])
    expect(flash()).toBe('')

    await click(button(LOCK, coMain()))
    expect(hasLock(coMain())).toBe(false)
    expect(storedPick(11).is_lock).toBe(false)
  })

  it('stays where it was when the old one can\'t be cleared', async () => {
    pool({ picks: lockedMain })
    await renderPage(Octagon)
    db.intercept = (r) => (r.op === 'upsert' ? DOWN : undefined)
    await click(button(LOCK, coMain()))
    expect([hasLock(mainCard()), hasLock(coMain())]).toEqual([true, false])
    expect(sent('fight_picks', 'upsert')).toHaveLength(1) // the new one can't go in beside it
    expect(flash()).toBe('Could not move your Lock — it\'s still on Topuria vs Pimblett')
  })

  it('goes back to the old fight when the new one can\'t be set, and says so', async () => {
    pool({ picks: lockedMain })
    await renderPage(Octagon)
    db.intercept = (r) => (r.op === 'upsert' && r.row.fight_id === 11 ? DOWN : undefined)
    await click(button(LOCK, coMain()))
    expect([hasLock(mainCard()), hasLock(coMain())]).toEqual([true, false])
    expect(storedPick(10)).toMatchObject({ is_lock: true, method: 'ko' })
    expect(flash()).toBe('Could not move your Lock — it\'s still on Topuria vs Pimblett')
  })

  it('says the Lock is gone when it can\'t be put back either', async () => {
    pool({ picks: lockedMain })
    await renderPage(Octagon)
    let writesLeft = 1 // clearing the old one works, then the line drops
    db.intercept = (r) => (r.op === 'upsert' && writesLeft-- <= 0 ? DOWN : undefined)
    await click(button(LOCK, coMain()))
    expect([hasLock(mainCard()), hasLock(coMain())]).toEqual([false, false])
    expect(storedPick(10).is_lock).toBe(false)
    expect(flash()).toBe('Could not move your Lock, and it came off the old fight — set it again')
  })

  it('ignores taps while a change is in flight', async () => {
    pool({ picks: both })
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'upsert' ? slow.promise : undefined)
    await tap(button(LOCK, mainCard()))
    await tap(button(LOCK, coMain()))
    await tap(button(LOCK, mainCard()))
    expect(hasLock(mainCard())).toBe(true)
    db.intercept = () => undefined
    slow.resolve(undefined)
    await settle()
    expect([storedPick(10).is_lock, storedPick(11).is_lock]).toEqual([true, false])
    expect(sent('fight_picks', 'upsert')).toHaveLength(1)

    await click(button(LOCK, coMain())) // and works again afterwards
    expect(storedPick(11).is_lock).toBe(true)
  })

  it('keeps a method picked while the Lock was moving', async () => {
    pool({ picks: lockedMain })
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'upsert' && !r.row.is_lock && r.row.fight_id === 10 ? slow.promise : undefined)
    await tap(button(LOCK, coMain()))
    await tap(button('Decision', coMain()))
    db.intercept = () => undefined
    slow.resolve(undefined)
    await settle()
    expect(storedPick(11)).toMatchObject({ is_lock: true, method: 'dec' })
  })

  it('undoes only the Lock when a newer change to that pick is waiting', async () => {
    pool({ picks: lockedMain })
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.op === 'upsert' && r.row.is_lock ? slow.promise : undefined)
    await tap(button(LOCK, coMain()))
    await tap(button('Decision', coMain()))
    db.intercept = () => undefined
    slow.resolve(DOWN)
    await settle()
    expect(storedPick(11)).toMatchObject({ is_lock: false, method: 'dec' })
    expect(storedPick(10).is_lock).toBe(true)
    expect([hasLock(mainCard()), hasLock(coMain())]).toEqual([true, false])
  })

  it('says so when it can\'t be taken off', async () => {
    pool({ picks: lockedMain })
    await renderPage(Octagon)
    db.intercept = (r) => (r.op === 'upsert' ? DOWN : undefined)
    await click(button(LOCK, mainCard()))
    expect(hasLock(mainCard())).toBe(true)
    expect(flash()).toContain('Could not save')
  })
})

describe('a Lock stranded on a scratched fight', () => {
  const stranded = { fights: [{ ...MAIN, scratched: true }, CO_MAIN], picks: [pick({ is_lock: true }), pick({ fight_id: 11 })] }

  it('can be freed on its own, and focus stays on the card', async () => {
    pool(stranded)
    await renderPage(Octagon)
    const free = button(FREE, mainCard())
    free.focus()
    await click(free)
    expect(writes().map(r => r.op)).toEqual(['delete'])
    expect(storedPick(10)).toBeUndefined()
    expect(storedPick(11).is_lock).toBe(false)
    expect(button(FREE)).toBeUndefined()
    expect(mainCard().contains(document.activeElement)).toBe(true)
    expect(document.activeElement.textContent).toContain('You took your Lock back.')
    expect(text()).toContain('Don\'t forget your ★ Lock')
  })

  it('moves with one tap on another fight', async () => {
    pool(stranded)
    await renderPage(Octagon)
    await click(button(LOCK, coMain()))
    expect(storedPick(10)).toBeUndefined()
    expect(storedPick(11).is_lock).toBe(true)
  })

  it.each([
    ['fails', () => DOWN],
    ['throws', () => { throw new TypeError('Load failed') }],
    ['is refused without an error, as RLS does', () => ({ data: [], error: null })],
  ])('stays put, with a word about it, when the delete %s', async (_, fail) => {
    pool(stranded)
    await renderPage(Octagon)
    db.intercept = (r) => (r.op === 'delete' ? fail() : undefined)
    await click(button(FREE, mainCard()))
    expect(button(FREE, mainCard())).toBeDefined()
    expect(text()).not.toContain('You took your Lock back')
    expect(flash()).toBe('Could not free your Lock — the event may have started')

    // Moving it needs the same delete: the new fight must not show a Lock.
    await click(button(LOCK, coMain()))
    expect(hasLock(coMain())).toBe(false)
    expect(flash()).toBe('Could not move your Lock — it\'s still on Topuria vs Pimblett')
    expect(sent('fight_picks', 'upsert')).toHaveLength(0)
  })

  it('says the Lock is off when the void pick went but the new Lock didn\'t take', async () => {
    pool(stranded)
    await renderPage(Octagon)
    db.intercept = (r) => (r.op === 'upsert' ? DOWN : undefined)
    await click(button(LOCK, coMain()))
    expect(hasLock(coMain())).toBe(false)
    expect(flash()).toBe('Could not move your Lock, and it came off the old fight — set it again')
  })

  it('offers no button without a Lock there, or once the event has started', async () => {
    pool({ ...stranded, picks: [pick()] })
    await renderPage(Octagon)
    expect(text()).toContain('Scratched from the card')
    expect(button(FREE)).toBeUndefined()
    closePage()

    pool({ ...stranded, events: [event({ starts_at: new Date(Date.now() - 3600000).toISOString() })] })
    await renderPage(Octagon)
    expect(text()).toContain('Scratched from the card')
    expect(button(FREE)).toBeUndefined()
  })
})

describe('the toast', () => {
  it('slides in along its own centre line and goes away by itself', async () => {
    vi.useFakeTimers()
    const pass = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
    try {
      pool({ picks: [] })
      await renderPage(Octagon, { waitFor: () => pass(1) })
      db.intercept = (r) => (r.op === 'upsert' ? DOWN : undefined)
      await click(fighter(mainCard(), 'Topuria'), { waitFor: () => pass(1) })
      const toast = document.querySelector('[role="alert"][aria-atomic="true"]').firstElementChild
      const name = toast.style.animation.match(/oc\w+/)[0]
      const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('')
      const frames = css.match(new RegExp(`@keyframes ${name}\\{from\\{([^}]*)\\}to\\{([^}]*)\\}`))
      expect(frames.slice(1).map(f => f.match(/translate\(-50%/)?.[0])).toEqual(['translate(-50%', 'translate(-50%'])
      await pass(3000)
      expect(flash()).toBe('')
    } finally {
      closePage()
      vi.useRealTimers()
    }
  })
})
