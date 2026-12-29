// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'

// A game's streak shares the date line in GameShell's header. It arrives after
// the board has drawn (useStreak reads the account's results), and since a
// streak now shows while today is still unplayed (at risk), a line of its own
// above the board pushed the board and its controls ~26px down mid-play: the
// last row of Knockout's grid off a 375x548 phone, and a jump under a thumb
// (F262, first fixed in Words). All nine games put it there.

vi.mock('./saveResult', () => ({ saveResult: vi.fn() }))
const streakNow = vi.hoisted(() => ({ days: 0 }))
vi.mock('./useStreak', () => ({ useStreak: () => ({ streak: streakNow.days, atRisk: true, loading: false, error: null }) }))

// The Archive's read finds no history; nobody belongs to a pool.
vi.mock('./supabase', () => {
  const query = () => {
    const q = { select: () => q, eq: () => q, order: () => q, range: () => q, then: (res, rej) => Promise.resolve({ data: [], error: null }).then(res, rej) }
    return q
  }
  return { supabase: { rpc: async () => ({ data: false, error: null }), from: query } }
})

// Node's own method-less localStorage shadows happy-dom's: give the games an
// in-memory one, emptied before each test.
function memoryStorage() {
  const data = new Map()
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)) },
    removeItem: (k) => { data.delete(k) },
    clear: () => { data.clear() },
    key: (i) => [...data.keys()][i] ?? null,
    get length() { return data.size },
  }
}
vi.stubGlobal('localStorage', memoryStorage())

// happy-dom has no Web Animations (Nums' and Link's tiles call el.animate).
if (!Element.prototype.animate) Element.prototype.animate = () => ({ cancel() {} })

const GAMES = [
  ['Words', (await import('./Words.jsx')).default],
  ['Nums', (await import('./Nums.jsx')).default],
  ['Link', (await import('./Link.jsx')).default],
  ['Mines', (await import('./Mines.jsx')).default],
  ['Weave', (await import('./Weave.jsx')).default],
  ['Faceoff', (await import('./Faceoff.jsx')).default],
  ['Gridiron', (await import('./Gridiron.jsx')).default],
  ['Knockout', (await import('./Knockout.jsx')).default],
  ['Scramble', (await import('./Scramble.jsx')).default],
]

const USER = { id: 'u-1', email: 'player@example.com', user_metadata: {} }

let host, root
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 21, 12))
  localStorage.clear()
  streakNow.days = 0
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

async function mount(Game) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<AuthContext.Provider value={{ user: USER, signOut() {} }}><Game /></AuthContext.Provider>)
  })
}
const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms) })
const click = (el) => act(async () => { el.click() })
const dateLine = () => host.querySelector('.gs-date')
// The text a screen reader can reach: everything outside aria-hidden subtrees.
function readable(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE || node.getAttribute('aria-hidden') === 'true') return ''
  return [...node.childNodes].map(readable).join('')
}
const spoken = (node) => readable(node).replace(/\s+/g, ' ').trim()
// The page's words, without its <style> sheets.
const pageText = () => [...host.querySelectorAll('*')]
  .filter(el => el.tagName !== 'STYLE')
  .flatMap(el => [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent))
  .join(' ')

async function pickArchiveDay(date) {
  await click(host.querySelector('button[aria-label="Archive"]'))
  await tick(0)
  await click(host.querySelector(`button[title="${date}"]`))
  await tick(200)
}

describe.each(GAMES)('%s: the streak shares the date line', (name, Game) => {
  it('reads as one phrase with the date, and nowhere else on the page', async () => {
    streakNow.days = 4
    await mount(Game)
    expect(spoken(dateLine())).toBe('October 21, 2026, 4 day streak')
    expect(pageText().match(/day streak/g)).toHaveLength(1)
    // One unbreakable piece at the line's own height (the emoji font's taller
    // metrics must not grow the header).
    const streak = [...dateLine().querySelectorAll('span')].find(s => s.textContent.endsWith('day streak'))
    expect(getComputedStyle(streak).whiteSpace).toBe('nowrap')
    expect(getComputedStyle(streak).lineHeight).toBe('1')
  })

  it('leaves the date line as it was with no streak', async () => {
    await mount(Game)
    expect(dateLine().textContent).toBe('October 21, 2026')
    expect(dateLine().children).toHaveLength(0)
    expect(pageText()).not.toContain('day streak')
  })

  it('leaves the streak off a replayed day, whose date it would seem to describe', async () => {
    streakNow.days = 4
    await mount(Game)
    await pickArchiveDay('2026-10-18')
    expect(dateLine().textContent).toBe('October 18, 2026')
    expect(pageText()).not.toContain('day streak')
  })
})
