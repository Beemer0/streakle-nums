// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { GAMES, GROUPS } from './games'
import { RESULT_SAVED } from './streak'

// Keyboard focus on Home: the game list is the site's primary navigation, so
// every row needs a focus ring a sighted keyboard user can see (F159).

vi.mock('./saveResult', () => ({ saveResult: vi.fn() }))

// Home reads the player's results (none, unless a test sets some, or fails
// with db.error); the account menu asks which pools they're in. db.reads
// counts the results reads; while db.held is an array, each read's answer (as
// the table stood when it was asked) waits there until a test releases it.
const db = vi.hoisted(() => ({ results: [], error: null, reads: 0, held: null }))
vi.mock('./supabase', () => {
  const query = (table) => {
    if (table === 'game_results') db.reads++
    const answer = () => (db.error ? { data: null, error: db.error } : { data: [...db.results], error: null })
    const q = {
      select: () => q, eq: () => q, order: () => q, range: () => q,
      then: (res, rej) => {
        const now = answer()
        const ready = db.held ? new Promise(release => db.held.push(release)) : Promise.resolve()
        return ready.then(() => now).then(res, rej)
      },
    }
    return q
  }
  return { supabase: { from: query, rpc: async () => ({ data: true, error: null }) } }
})

const { default: Home } = await import('./Home.jsx')
const { default: AppRoutes } = await import('./App.jsx')
const { refreshPoolMemberships } = await import('./usePoolMemberships.js')

const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const css = source('./index.css')
const homeSource = source('./Home.jsx')

// ─── Colour maths (WCAG relative luminance) ─────────────────────────────────
const token = (name) => css.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`))[1]
const channels = (colour) => {
  const hex = colour.match(/^#([0-9a-f]{6})$/i)
  if (hex) return [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16))
  const rgb = colour.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (rgb) return rgb.slice(1, 4).map(Number)
  throw new Error(`Unparsed colour: ${colour}`)
}
const luminance = (colour) => {
  const [r, g, b] = channels(colour).map(v => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const px = (value) => parseFloat(value) || 0

// ─── Rendering ──────────────────────────────────────────────────────────────
let host, root
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })
async function render(user = null) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await rerender(user)
}
// The same Home with a new session value (a sign-in, a sign-out, a refresh).
async function rerender(user) {
  await act(async () => {
    root.render(
      <AuthContext.Provider value={{ user, signOut: () => {} }}>
        <Home />
      </AuthContext.Provider>,
    )
  })
  await flush()
}
const gameRows = () => [...host.querySelectorAll('nav a.game-row')]
// Computed style, read only after focus has moved (happy-dom caches it).
async function focusedStyle(el) {
  await act(async () => { el.focus() })
  expect(document.activeElement).toBe(el)
  return getComputedStyle(el)
}

beforeAll(() => {
  // The global focus ring lives in index.css; Home's own <style> renders with it.
  const style = document.createElement('style')
  style.textContent = css
  document.head.appendChild(style)
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-23T12:00:00'))
  refreshPoolMemberships()
  db.results = []
  db.error = null
  db.reads = 0
  db.held = null
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

describe('Home game list focus ring', () => {
  it('draws every row\'s ring inside the row, clear of the group card\'s clip — first rows included', async () => {
    await render()
    const rows = gameRows()
    expect(rows.map(r => r.getAttribute('href'))).toEqual(GAMES.map(g => g.path))
    // The first row of each group is the one whose ring used to vanish entirely.
    const firsts = [...host.querySelectorAll('nav section')].map(s => s.querySelector('a.game-row'))
    expect(firsts).toHaveLength(GROUPS.length)
    expect(firsts.every(f => rows.includes(f))).toBe(true)

    for (const row of rows) {
      const name = row.getAttribute('href')
      const ring = await focusedStyle(row)
      const card = getComputedStyle(row.parentElement)
      // The group card clips its rows to its rounded corners…
      expect(card.overflow).toBe('hidden')
      expect(ring.outlineStyle, name).toBe('solid')
      expect(px(ring.outlineWidth), name).toBeGreaterThanOrEqual(2)
      // …so the ring's outer edge must sit inside the row's own border edge
      // (a later row paints over anything outside it)…
      const inset = -px(ring.outlineOffset) - px(ring.outlineWidth)
      expect(inset, name).toBeGreaterThanOrEqual(0)
      // …and its square corner inside the card's inner corner curve.
      const radius = px(card.borderTopLeftRadius) - px(card.borderTopWidth)
      expect(radius).toBeGreaterThan(0)
      expect(Math.SQRT2 * (radius - inset), name).toBeLessThanOrEqual(radius)
    }
  })

  it('puts the ring on the row\'s own surface, past the game stripe, at 3:1 or more at rest and hovered', async () => {
    await render()
    const hoverToken = homeSource.match(/\.game-row:hover\s*\{\s*background:\s*var\((--[a-z-]+)\)/)[1]
    for (const row of gameRows()) {
      const name = row.getAttribute('href')
      const ring = await focusedStyle(row)
      const stripe = px(ring.borderLeftWidth)
      expect(stripe, name).toBeGreaterThan(0)
      expect(-px(ring.outlineOffset) - px(ring.outlineWidth), name).toBeGreaterThanOrEqual(stripe)
      expect(channels(ring.outlineColor)).toEqual(channels(token('--gold')))
      expect(channels(ring.backgroundColor)).toEqual(channels(token('--surface')))
      expect(contrast(ring.outlineColor, ring.backgroundColor), name).toBeGreaterThanOrEqual(3)
      expect(contrast(ring.outlineColor, token(hoverToken)), name).toBeGreaterThanOrEqual(3)
    }
  })

  it('leaves Home\'s other focusable elements unclipped, with the global outset ring', async () => {
    await render({ id: 'u-1', email: 'u-1@example.com', user_metadata: { full_name: 'Uma' } })
    const trigger = host.querySelector('button[aria-label="Account menu"]')
    await act(async () => { trigger.click() })
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    const footerLink = host.querySelector('footer a')
    const menuItems = [...host.querySelectorAll('a[href], button')]
      .filter(el => !el.classList.contains('game-row') && el !== footerLink)
    const names = menuItems.map(el => el.getAttribute('aria-label') || el.textContent.trim())
    expect(names).toEqual(['Account menu', '🏆 Pool History', 'Sign out', 'Privacy page', 'No ads', 'Allow ads'])

    for (const el of [footerLink, ...menuItems]) {
      const ring = await focusedStyle(el)
      expect(ring.outlineStyle).toBe('solid')
      expect(px(ring.outlineOffset)).toBeGreaterThanOrEqual(0)
      for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
        expect(['visible', ''], `${el.textContent.trim()} inside a clipping box`).toContain(getComputedStyle(up).overflow)
      }
    }
  })
})

describe('Home rows\' call to action (F64)', () => {
  const cta = (path) => host.querySelector(`a.game-row[href="${path}"] .game-cta`).textContent

  it('says what a row opens: Play, Play Again, and a lost day\'s finished board', async () => {
    db.results = [
      { game: 'link', puzzle_date: '2026-10-23', completed: false },
      { game: 'words', puzzle_date: '2026-10-23', completed: true },
      { game: 'weave', puzzle_date: '2026-10-22', completed: false }, // yesterday's
    ]
    await render({ id: 'u-1', email: 'u-1@example.com', user_metadata: {} })

    const link = host.querySelector('a.game-row[href="/link"]')
    expect(link.textContent).toContain('✗ Tried')
    // The row opens today's game, where the finished board and its result
    // show — not the Archive, which only that page's own button opens.
    expect(cta('/link')).toBe('See result →')
    expect(cta('/words')).toBe('Play Again →')
    expect(cta('/weave')).toBe('Play →')
    expect(GAMES.filter(g => !['link', 'words'].includes(g.key)).every(g => cta(g.path) === 'Play →')).toBe(true)
    expect(host.textContent).not.toContain('Archive')
  })
})

// What a screen reader reads (aria-hidden left out) and what the eye sees
// (.sr-only left out), spaces collapsed.
function textOf(node, skip) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE || skip(node)) return ''
  return [...node.childNodes].map(n => textOf(n, skip)).join('')
}
const heard = (el) => textOf(el, n => n.getAttribute('aria-hidden') === 'true').replace(/\s+/g, ' ').trim()
const seen = (el) => textOf(el, n => n.classList.contains('sr-only')).replace(/\s+/g, ' ').trim()

describe('Home rows\' streaks (F154, F219)', () => {
  const PLAYER = { id: 'u-1', email: 'u-1@example.com', user_metadata: {} }
  const row = (path) => host.querySelector(`a.game-row[href="${path}"]`)
  const won = (game, ...dates) => dates.map(puzzle_date => ({ game, puzzle_date, completed: true }))
  const lost = (game, puzzle_date) => ({ game, puzzle_date, completed: false })

  it('keeps a streak alive while today is unplayed, marked at risk to the eye and to screen readers', async () => {
    db.results = [
      ...won('words', '2026-10-21', '2026-10-22'), // today (10-23) unplayed
      ...won('link', '2026-10-21', '2026-10-22', '2026-10-23'),
      ...won('weave', '2026-10-21', '2026-10-22'), lost('weave', '2026-10-23'),
      ...won('nums', '2026-10-20', '2026-10-21'), // yesterday missed
    ]
    await render(PLAYER)

    expect(seen(row('/words'))).toContain('🔥 2 ⏳')
    expect(heard(row('/words'))).toContain('2-day streak, play today to keep it')
    expect(seen(row('/link'))).toContain('🔥 3')
    expect(heard(row('/link'))).toContain('3-day streak')
    expect(seen(row('/link'))).not.toContain('⏳')
    expect(heard(row('/link'))).not.toContain('play today')
    for (const path of ['/weave', '/nums']) {
      expect(seen(row(path))).not.toContain('🔥')
      expect(heard(row(path))).not.toContain('streak')
    }
  })

  it('draws an at-risk streak in a token colour, readable at 4.5:1 on the row at rest and hovered', async () => {
    db.results = won('words', '2026-10-22')
    await render(PLAYER)
    const hoverToken = homeSource.match(/\.game-row:hover\s*\{\s*background:\s*var\((--[a-z-]+)\)/)[1]
    const streak = row('/words').querySelector('.game-streak')
    expect(seen(streak)).toBe('🔥 1 ⏳')
    // happy-dom doesn't resolve var() in inline styles: read the token itself.
    const [, name] = streak.getAttribute('style').match(/(?:^|;)\s*color:\s*var\((--[a-z0-9-]+)\)/)
    expect(contrast(token(name), token('--surface'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token(name), token(hoverToken))).toBeGreaterThanOrEqual(4.5)
  })

  it('logs a failed read, and shows no results it does not have', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    db.error = { message: 'offline' }
    await render(PLAYER)
    expect(log).toHaveBeenCalledWith('Error loading results:', db.error)
    expect(host.querySelector('.home-badge').textContent).toBe('New puzzles every day')
    expect(gameRows().every(r => !r.querySelector('.game-status'))).toBe(true)
    log.mockRestore()
  })

  // saveResult announces each result that reaches the database.
  const saved = async (detail) => {
    await act(async () => {
      window.dispatchEvent(new CustomEvent(RESULT_SAVED, { detail: { puzzleDate: '2026-10-23', completed: true, ...detail } }))
    })
    await flush()
  }

  // Signing in lands on Home while AuthProvider sends what the player won as
  // a guest, and that write can land after Home's read: Home must catch up,
  // not settle on "play today to keep it" for a game already won today.
  it('catches up when one of the player\'s results reaches the database after it read', async () => {
    db.results = won('words', '2026-10-21', '2026-10-22')
    await render(PLAYER)
    expect(seen(row('/words'))).toContain('🔥 2 ⏳')
    expect(db.reads).toBe(1)

    // Another player's result (an earlier session on this device) isn't theirs.
    await saved({ userId: 'u-2', game: 'words' })
    expect(db.reads).toBe(1)

    db.results = [...db.results, ...won('words', '2026-10-23')]
    await saved({ userId: PLAYER.id, game: 'words' })
    expect(db.reads).toBe(2)
    expect(seen(row('/words'))).toContain('✓ Done')
    expect(seen(row('/words'))).toContain('🔥 3')
    expect(seen(row('/words'))).not.toContain('⏳')
    expect(row('/words').querySelector('.game-cta').textContent).toBe('Play Again →')
    expect(host.querySelector('.home-badge').textContent).toContain(`1 of ${GAMES.length} done today`)
  })

  it('shows the newest read\'s answer when an older one arrives after it', async () => {
    db.results = won('words', '2026-10-21', '2026-10-22')
    db.held = []
    await render(PLAYER)
    db.results = [...db.results, ...won('words', '2026-10-23')]
    await saved({ userId: PLAYER.id, game: 'words' })
    expect(db.held).toHaveLength(2)

    // The read after the win answers first, the one from before it last.
    await act(async () => { db.held[1]() })
    await flush()
    await act(async () => { db.held[0]() })
    await flush()
    expect(seen(row('/words'))).toContain('✓ Done')
    expect(seen(row('/words'))).toContain('🔥 3')
    expect(seen(row('/words'))).not.toContain('⏳')
  })

  it('reads once per player, not again each time the session object is replaced', async () => {
    db.results = won('words', '2026-10-22')
    await render(PLAYER)
    await rerender({ ...PLAYER }) // e.g. a token refresh: same player, new object
    expect(db.reads).toBe(1)

    // Signed out: nothing of theirs shows, and their saves no longer re-read.
    await rerender(null)
    expect(gameRows().every(r => !r.querySelector('.game-status'))).toBe(true)
    await saved({ userId: PLAYER.id, game: 'words' })
    expect(db.reads).toBe(1)

    await rerender({ id: 'u-2', email: 'u-2@example.com', user_metadata: {} })
    expect(db.reads).toBe(2)
  })
})

describe('Home\'s Sign in link for guests (F263)', () => {
  async function renderApp() {
    window.history.replaceState(null, '', '/')
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    await act(async () => {
      root.render(
        <AuthContext.Provider value={{ user: null, loading: false, signOut: async () => true }}>
          <AppRoutes />
        </AuthContext.Provider>,
      )
    })
  }

  it('scrolls away with the page instead of floating over the game rows', async () => {
    await renderApp()
    const link = host.querySelector('a.sign-in-banner')
    expect(link.getAttribute('href')).toBe('/login')
    const style = getComputedStyle(link)
    // Pinned to the page's top-right corner, where it always sat, rather than
    // to the screen, where a scrolled row's Play button slid under it.
    expect(style.position).toBe('absolute')
    expect([style.top, style.right]).toEqual(['16px', '16px'])
    for (let up = link.parentElement; up && up !== document.body; up = up.parentElement) {
      expect(['fixed', 'sticky']).not.toContain(getComputedStyle(up).position)
    }
  })
})
