// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { db, resetPool, event, fight, pick, PEOPLE } from './fixtures/fakePool'
import { renderPage, closePage, page, text, button, group, heard, click } from './fixtures/page'

vi.mock('../supabase', async () => ({ supabase: (await import('./fixtures/fakePool')).supabase }))
vi.mock('../usePoolMemberships', () => ({ refreshPoolMemberships: () => {}, usePoolMemberships: () => ({ poolIds: [], error: null }) }))

const { default: Octagon } = await import('../Octagon.jsx')

const HOUR = 3600000
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString()
const LIVE = event({ starts_at: ago(1) })
const PICKS = [
  pick({ user_id: 'u-ana', winner: 'a', method: 'ko', round: 2, is_lock: true }),
  pick({ user_id: 'u-bo', winner: 'b', method: 'dec' }),
]
const picksOf = (names = 'Topuria vs Pimblett') => page().querySelector(`[role="region"][aria-label="Everyone's picks: ${names}"]`)
const showPicks = () => click(button('Everyone\'s picks: Topuria vs Pimblett'))

afterEach(closePage)

describe('a fight nobody won', () => {
  it.each([['draw', 'Draw'], ['nc', 'No contest']])('shows everyone\'s picks neutrally on a %s', async (winner, says) => {
    resetPool({ viewer: 'u-bo', events: [LIVE], fights: [fight({ winner })], picks: PICKS })
    await renderPage(Octagon)
    await showPicks()
    const region = picksOf()
    expect(region.textContent).not.toMatch(/✗|✓/)
    expect(heard(region.querySelector('ul'))).not.toMatch(/wrong|correct/)
    expect(region.textContent).toContain(`${says} — this fight scores nobody`)

    const [bo, ana] = region.querySelectorAll('li')
    expect(bo.textContent).toContain('Pimblett')
    expect(ana.textContent).toContain('Topuria')
    expect(ana.textContent).toContain('KO/TKO')
    const colours = [...region.querySelectorAll('li span')].map(s => s.style.color)
    expect(colours).not.toContain('var(--danger-text)')
    expect(colours).not.toContain('var(--success-text)')
  })

  it('still marks hits and misses on a decided fight, and nothing on an open one', async () => {
    resetPool({ viewer: 'u-bo', events: [LIVE], fights: [fight({ winner: 'a', method: 'ko', end_round: 2 })], picks: PICKS })
    await renderPage(Octagon)
    await showPicks()
    expect(picksOf().textContent).toContain('✗ Pimblett')
    expect(picksOf().textContent).toContain('✓ Topuria')
    expect(picksOf().textContent).not.toContain('scores nobody')
    expect(text()).toContain('✓ Topuria · KO/TKO · R2')
    closePage()

    resetPool({ viewer: 'u-new', members: PEOPLE.map(p => p.user_id), events: [LIVE], fights: [fight()], picks: PICKS })
    await renderPage(Octagon)
    await showPicks()
    expect(picksOf().textContent).not.toMatch(/✗|✓/)
    expect(picksOf().textContent).toContain('Neo (you)No pick')
  })
})

describe('the event the page opens on', () => {
  const chip = (name) => [...group('Events').querySelectorAll('button')].find(b => b.textContent.startsWith(name))
  const shown = () => [...group('Events').querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent.split(' · ')[0])
  const NEXT = event({ id: 2, name: 'UFC 1000' })
  const nextFight = fight({ id: 20, event_id: 2, fighter_a: 'Jones', fighter_b: 'Miocic' })

  it('is the live card, not the next one, until the player picks another', async () => {
    resetPool({ viewer: 'u-bo', events: [LIVE, NEXT], fights: [fight(), nextFight] })
    await renderPage(Octagon)
    expect(shown()).toEqual(['UFC 999'])
    await click(chip('UFC 1000'))
    expect(shown()).toEqual(['UFC 1000'])
    expect(text()).toContain('Miocic')
  })

  it('stays on last night\'s results, then moves on to the next card', async () => {
    const graded = fight({ winner: 'a', method: 'dec' })
    resetPool({ viewer: 'u-bo', events: [event({ starts_at: ago(20) }), NEXT], fights: [graded, nextFight] })
    await renderPage(Octagon)
    expect(shown()).toEqual(['UFC 999'])
    closePage()

    resetPool({ viewer: 'u-bo', events: [event({ starts_at: ago(30) }), NEXT], fights: [graded, nextFight] })
    await renderPage(Octagon)
    expect(shown()).toEqual(['UFC 1000'])
  })
})

describe('Standings', () => {
  const rows = (title) => {
    const heading = [...page().querySelectorAll('div')].find(d => d.textContent === title && !d.children.length)
    return [...heading.parentElement.children].slice(1).map(r => r.textContent)
  }

  it('is a vacant belt and an empty table before the first graded event', async () => {
    resetPool({ viewer: 'u-bo', events: [event()], fights: [fight()] })
    await renderPage(Octagon)
    await click(button('Standings'))
    expect(text()).toContain('The belt is vacant')
    expect(rows('All-time')).toEqual(['Nothing scored yet — the first graded event starts the count.'])
  })

  it('runs live during an event, and counts it for the belt once it is graded', async () => {
    const second = fight({ id: 11, bout_order: 2, fighter_a: 'Aspinall', fighter_b: 'Gane' })
    const won = fight({ winner: 'a', method: 'ko', end_round: 2 })
    resetPool({ viewer: 'u-bo', events: [LIVE], fights: [won, second], picks: PICKS })
    await renderPage(Octagon)
    await click(button('Standings'))
    expect(rows('UFC 999 · live')).toEqual(['1AAna1 winner40', '2BBo (you)0 winners0'])
    expect(text()).toContain('The belt is vacant')
    closePage()

    resetPool({
      viewer: 'u-bo', picks: [...PICKS, pick({ user_id: 'u-bo', fight_id: 20, event_id: 2, winner: 'a' }), pick({ user_id: 'u-ana', fight_id: 20, event_id: 2, winner: 'b' })],
      events: [event({ id: 2, name: 'UFC 998', starts_at: ago(900) }), LIVE],
      fights: [fight({ id: 20, event_id: 2, winner: 'a', method: 'dec' }), won, { ...second, scratched: true }],
    })
    await renderPage(Octagon)
    await click(button('Standings'))
    expect(rows('UFC 999')).toEqual(['1AAna1 winner40', '2BBo (you)0 winners0'])
    expect(rows('All-time')).toEqual(['1AAna2 events40', '2BBo (you)2 events10'])
    expect(rows('Form · last 6 events')).toHaveLength(2)
    expect(text()).toMatch(/Pool champion\s*Ana\s*0 defenses/)

    await click(button('Lineage'))
    const dialog = page().querySelector('[role="dialog"]')
    expect(dialog.textContent).toContain('Bo claimed the vacant beltUFC 998')
    expect(dialog.textContent).toContain('Ana took the beltUFC 999')
  })

  it('says when picks are in for an event that hasn\'t started', async () => {
    resetPool({ viewer: 'u-bo', events: [event()], fights: [fight()], picks: [pick()] })
    await renderPage(Octagon)
    await click(button('Standings'))
    expect(rows('UFC 999 · picks in')).toEqual(['1BBo (you)0 winners0'])
  })
})

describe('an empty pool', () => {
  it('tells a member to wait and the admin where to start', async () => {
    resetPool({ viewer: 'u-bo' })
    await renderPage(Octagon)
    expect(text()).toContain('No event on the card yet.')
    expect(text()).not.toContain('Admin')
    closePage()
    resetPool({ viewer: 'u-ana' })
    await renderPage(Octagon)
    expect(text()).toContain('Head to the Admin tab')
  })

  it('shows a member\'s photo when they have one', async () => {
    resetPool({ viewer: 'u-bo', events: [LIVE], fights: [fight()], picks: PICKS })
    db.intercept = (r) => (r.table === 'get_pool_members'
      ? { data: [{ ...PEOPLE[1], avatar_url: 'https://lh3.googleusercontent.com/bo' }, { ...PEOPLE[0], display_name: null }], error: null }
      : undefined)
    await renderPage(Octagon)
    await showPicks()
    expect(picksOf().querySelector('img').getAttribute('src')).toBe('https://lh3.googleusercontent.com/bo')
    expect(picksOf().textContent).toContain('?Player')
  })
})
