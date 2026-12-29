// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { db, resetPool, sent, event, fight, pick, INVITE } from './fixtures/fakePool'
import { renderPage, rerenderAs, closePage, page, text, button, field, click, type, submit, settle, deferred } from './fixtures/page'

vi.mock('../supabase', async () => ({ supabase: (await import('./fixtures/fakePool')).supabase }))
const { refreshPoolMemberships } = vi.hoisted(() => ({ refreshPoolMemberships: vi.fn() }))
vi.mock('../usePoolMemberships', () => ({ refreshPoolMemberships, usePoolMemberships: () => ({ poolIds: [], error: null }) }))

const { default: Octagon } = await import('../Octagon.jsx')

const DOWN = { data: null, error: { message: 'Failed to fetch' } }
const CARD = { events: [event()], fights: [fight()] }

let logged
beforeEach(() => {
  refreshPoolMemberships.mockClear()
  logged = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { closePage(); logged.mockRestore() })

describe('a pool that can\'t be read', () => {
  it.each(['get_pool_members', 'ufc_events', 'fights', 'fight_picks'])(
    'offers a member a retry, never the join form, when %s fails', async (table) => {
      resetPool({ viewer: 'u-bo', ...CARD })
      db.intercept = (r) => (r.table === table ? DOWN : undefined)
      await renderPage(Octagon)
      expect(text()).toContain('Couldn\'t load the pool')
      expect(text()).not.toContain('Join the pool')
      expect(field('Invite code', page())).toBeNull()
      expect(logged).toHaveBeenCalledWith('Error loading the pool:', DOWN.error)
    })

  it('treats a read that throws the same way', async () => {
    resetPool({ viewer: 'u-bo', ...CARD })
    db.intercept = () => { throw new TypeError('Load failed') }
    await renderPage(Octagon)
    expect(text()).toContain('Couldn\'t load the pool')
    expect(text()).not.toContain('Join the pool')
  })

  it('keeps the button and its focus while retrying, then moves focus to the content', async () => {
    resetPool({ viewer: 'u-bo', ...CARD })
    db.intercept = (r) => (r.table === 'fights' ? DOWN : undefined)
    await renderPage(Octagon)
    const retry = button('Try again')
    retry.focus()

    // Still down: the same button, focus on it, and a new alert, so that
    // screen readers say it again.
    const alert = () => [...page().querySelectorAll('[role="alert"]')].find(a => a.textContent.startsWith('Couldn\'t load the pool'))
    const first = alert()
    await click(retry)
    expect(alert()).toBeTruthy()
    expect(alert()).not.toBe(first)
    expect(button('Try again')).toBe(retry)
    expect(document.activeElement).toBe(retry)

    // Back up, slowly: a second tap meanwhile asks nothing more.
    const slow = deferred()
    db.intercept = (r) => (r.table === 'fights' ? slow.promise : undefined)
    db.requests = []
    await click(retry)
    expect(retry.textContent).toBe('Trying again…')
    expect(document.activeElement).toBe(retry)
    await click(retry)
    expect(sent('fights')).toHaveLength(1)

    slow.resolve(undefined)
    await settle()
    expect(text()).toContain('Topuria')
    expect(page().contains(document.activeElement)).toBe(true)
    expect(document.activeElement.textContent).toContain('UFC 999')
  })

  it('reads the pool once per account, not each time the auth client renews the user', async () => {
    resetPool({ viewer: 'u-bo', ...CARD })
    await renderPage(Octagon)
    await rerenderAs(Octagon, 'u-bo')
    expect(sent('ufc_events')).toHaveLength(1)

    // Another account on the same page starts from nothing.
    db.intercept = () => DOWN
    await rerenderAs(Octagon, 'u-ana')
    expect(text()).toContain('Couldn\'t load the pool')
    expect(text()).not.toContain('Topuria')
  })
})

describe('reading the picks', () => {
  it('reads past PostgREST\'s 1,000 rows, in a total order', async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => pick({ user_id: 'u-ana', fight_id: 100 + i, event_id: 2 }))
    resetPool({
      viewer: 'u-bo',
      events: [event({ id: 2, name: 'UFC 1', starts_at: '2020-01-01T00:00:00Z' }), event()],
      fights: [fight({ id: 5000 })],
      picks: [pick({ fight_id: 5000, winner: 'b' }), ...rows],
    })
    await renderPage(Octagon)
    expect(sent('fight_picks').map(r => [r.order, r.range])).toEqual([
      [['fight_id', 'user_id'], [0, 999]],
      [['fight_id', 'user_id'], [1000, 1999]],
    ])
    // Bo's own pick is on the newest fight: it sorts last, on the second page.
    expect(text()).toContain('You\'ve picked 1 of 1 fights')
  })
})

describe('joining', () => {
  const join = async (code) => {
    await type(field('Invite code'), code)
    await submit(page().querySelector('form'))
  }
  const alert = () => page().querySelector('form [role="alert"]')

  it.each([
    ['comes back as an error', () => DOWN],
    ['throws', () => { throw new TypeError('Load failed') }],
  ])('says it couldn\'t check the code when the request %s', async (_, fail) => {
    resetPool({ viewer: 'u-new', ...CARD })
    await renderPage(Octagon)
    db.intercept = (r) => (r.table === 'join_pool' ? fail() : undefined)
    await join(INVITE)
    expect(alert().textContent).toBe('Couldn\'t check the code — check your connection and try again')
    expect(text()).not.toContain('Wrong code')
    // The code may well be right, so the field isn't marked invalid.
    const input = field('Invite code')
    expect(input.getAttribute('aria-invalid')).toBe('false')
    expect(input.getAttribute('aria-describedby')).toBe(alert().id)
    expect(input.value).toBe(INVITE)

    db.intercept = () => undefined
    await submit(page().querySelector('form'))
    expect(text()).toContain('Topuria')
    expect(refreshPoolMemberships).toHaveBeenCalledTimes(1)
    expect(page().contains(document.activeElement)).toBe(true)
  })

  it('calls the code wrong only when the server says so', async () => {
    resetPool({ viewer: 'u-new', ...CARD })
    await renderPage(Octagon)
    await join('nope')
    expect(alert().textContent).toBe('Wrong code — try again')
    expect(field('Invite code').getAttribute('aria-invalid')).toBe('true')
  })

  it('offers the retry, not the join form again, when the pool can\'t be read after joining', async () => {
    resetPool({ viewer: 'u-new', ...CARD })
    await renderPage(Octagon)
    db.intercept = (r) => (r.table === 'fights' ? DOWN : undefined)
    await join(INVITE)
    expect(text()).toContain('Couldn\'t load the pool')
    expect(text()).not.toContain('Join the pool')
    expect(page().contains(document.activeElement)).toBe(true)

    db.intercept = () => undefined
    await click(button('Try again'))
    expect(text()).toContain('Topuria')
  })

  it('ignores a second submit while the first is being checked', async () => {
    resetPool({ viewer: 'u-new', ...CARD })
    await renderPage(Octagon)
    const slow = deferred()
    db.intercept = (r) => (r.table === 'join_pool' ? slow.promise : undefined)
    await join(INVITE)
    expect(text()).toContain('Joining…')
    await submit(page().querySelector('form'))
    expect(sent('join_pool')).toHaveLength(1)
    await act(async () => { slow.resolve(undefined) })
    await settle()
    expect(text()).toContain('Topuria')
  })
})
