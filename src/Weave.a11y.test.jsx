// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { generatePuzzle, colours, swap, isActive, ACTIVE, MAX_SWAPS, SIZE } from './weave/engine'

// Weave for keyboard and screen-reader users: every tile is named by its
// place, letter and colour, each move is announced with what it left, and the
// end of a live game moves focus to the result.
const { saveResult } = vi.hoisted(() => ({ saveResult: vi.fn() }))
vi.mock('./saveResult', () => ({ saveResult }))

// The Archive and streak reads find no history; nobody belongs to a pool.
vi.mock('./supabase', () => {
  const query = () => {
    const q = { select: () => q, eq: () => q, order: () => q, range: () => q, then: (res, rej) => Promise.resolve({ data: [], error: null }).then(res, rej) }
    return q
  }
  return {
    supabase: {
      auth: { getUser: async () => ({ data: { user: null }, error: null }) },
      rpc: async () => ({ data: false, error: null }),
      from: query,
    },
  }
})

// happy-dom has no Web Animations; a swap FLIPs its two tiles with el.animate.
if (!Element.prototype.animate) Element.prototype.animate = () => ({ cancel() {} })

const { default: WeaveGame } = await import('./Weave.jsx')

const KEY = 'streakle-weave'
const TODAY = '2026-10-26'
const USER = { id: 'u-1', email: 'player@example.com', user_metadata: {} }
const { solution, start, words } = generatePuzzle(TODAY)
const DESC = {
  green: 'correct',
  yellow: 'belongs elsewhere in its row or column',
  grey: 'not needed in its row or column',
}

// Node 25's own localStorage (no --localstorage-file, so no methods) shadows
// happy-dom's; each test gets a fresh in-memory one that survives its reloads.
function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)) },
    removeItem: (k) => { m.delete(k) },
    clear: () => { m.clear() },
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size },
  }
}

let host, root
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 26, 12))
  saveResult.mockReset()
  vi.stubGlobal('localStorage', memoryStorage())
})
afterEach(() => {
  if (root) unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

// Rendered as main.jsx does, effects run twice on mount included.
async function mount() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<StrictMode><AuthContext.Provider value={{ user: USER, signOut() {} }}><WeaveGame /></AuthContext.Provider></StrictMode>)
  })
}
function unmount() {
  act(() => root.unmount())
  host.remove()
  root = null
}
async function reload() {
  unmount()
  await mount()
}

const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms) })
// A real press focuses what it lands on first (a mousedown does; el.click() doesn't).
const press = (el) => act(async () => { el.focus(); el.click() })
const key = (k) => act(async () => {
  document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
})
const grid = () => host.querySelector('[role="group"]')
const tile = (i) => host.querySelector(`[data-idx="${i}"]`)
const result = () => host.querySelector('section[aria-labelledby]')
const resultTitle = () => document.getElementById(result().getAttribute('aria-labelledby')).textContent
const live = () => host.querySelector('.wv-sr-only[aria-live="polite"]').textContent.replace(/\u200b/g, '')
const stored = () => JSON.parse(localStorage.getItem(KEY))
const place = (i) => `row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}`
const nameOf = (i, letter, desc) => `R${place(i).slice(1)}: ${letter}, ${desc}`

// Two misplaced tiles with different letters, whose swap passes `fits`.
function pairOf(board, fits) {
  const wrong = ACTIVE.filter(i => board[i] !== solution[i])
  return wrong.flatMap(i => wrong.map(j => [i, j])).find(([i, j]) => board[i] !== board[j] && fits(swap(board, i, j)))
}
// Today, mid-game: `board` with `left` swaps to go.
const saveBoard = (board, left) => localStorage.setItem(KEY, JSON.stringify({ v: 1, date: TODAY, board, left }))
// One swap from solved: the solution with two different letters swapped.
const LAST_PAIR = [ACTIVE[0], ACTIVE.find(i => solution[i] !== solution[ACTIVE[0]])]
const ALMOST = swap(solution, ...LAST_PAIR)
async function win(left = 5) {
  saveBoard(ALMOST, left)
  await mount()
  for (const i of LAST_PAIR) await press(tile(i))
}
async function lose() {
  saveBoard(start, 1)
  await mount()
  for (const i of pairOf(start, b => b !== solution)) await press(tile(i))
}

describe('Weave board semantics', () => {
  it('is a labelled group of tiles named by place, letter and colour; the holes are hidden', async () => {
    await mount()
    expect(grid().getAttribute('aria-label')).toBe('Weave board: three words across, three down')
    const col = colours(start, solution)
    expect(new Set(ACTIVE.map(i => col[i])).size).toBe(3) // the day's scramble has all three colours
    ;[...grid().children].forEach((el, i) => {
      if (!isActive(i)) { expect(el.getAttribute('aria-hidden')).toBe('true'); return }
      expect(el.tagName).toBe('BUTTON')
      expect(el.getAttribute('aria-label')).toBe(nameOf(i, start[i], DESC[col[i]]))
      expect(el.getAttribute('aria-pressed')).toBe('false')
      expect(el.getAttribute('aria-disabled')).toBe(String(col[i] === 'green')) // green is locked
    })
  })

  it('has one Tab stop, which arrows move over the tiles, skipping holes and stopping at the edges', async () => {
    await mount()
    const tabStops = () => ACTIVE.filter(i => tile(i).tabIndex === 0)
    expect(tabStops()).toEqual([0])
    await act(async () => { tile(0).focus() })
    // Row 1 is all tiles; column 2 has a hole on row 2.
    await key('ArrowRight')
    expect(document.activeElement).toBe(tile(1))
    await key('ArrowDown')
    expect(document.activeElement).toBe(tile(2 * SIZE + 1))
    expect(tabStops()).toEqual([2 * SIZE + 1])
    await key('ArrowLeft')
    await key('ArrowLeft')
    expect(document.activeElement).toBe(tile(2 * SIZE))
  })
})

describe('Weave announcements', () => {
  it('says what is selected, and Escape or a second press clears it', async () => {
    await mount()
    const [a] = pairOf(start, () => true)
    await press(tile(a))
    expect(tile(a).getAttribute('aria-pressed')).toBe('true')
    expect(live()).toBe(`Selected ${start[a]}. Choose a tile to swap it with.`)
    await key('Escape')
    expect(tile(a).getAttribute('aria-pressed')).toBe('false')
    expect(live()).toBe('Selection cleared.')
    await press(tile(a))
    await press(tile(a))
    expect(tile(a).getAttribute('aria-pressed')).toBe('false')
    expect(live()).toBe('Selection cleared.')
  })

  it('a swap says where both letters landed, their colours and the swaps left; focus stays on the board', async () => {
    await mount()
    const [a, b] = pairOf(start, () => true)
    await press(tile(a))
    await press(tile(b))
    const after = swap(start, a, b), col = colours(after, solution)
    expect(live()).toBe(`Swapped. R${place(a).slice(1)} is ${after[a]}, ${DESC[col[a]]}; ` +
      `${place(b)} is ${after[b]}, ${DESC[col[b]]}. ${MAX_SWAPS - 1} swaps left.`)
    for (const i of ACTIVE) expect(tile(i).getAttribute('aria-label')).toBe(nameOf(i, after[i], DESC[col[i]]))
    expect(document.activeElement).toBe(tile(b))
  })

  it('says a swap of two equal letters cost nothing', async () => {
    const wrong = ACTIVE.filter(i => start[i] !== solution[i])
    const pair = wrong.flatMap(i => wrong.map(j => [i, j])).find(([i, j]) => i < j && start[i] === start[j])
    saveBoard(start, 9)
    await mount()
    for (const i of pair) await press(tile(i))
    expect(live()).toBe('Same letter — no swap used')
    expect(host.querySelector('.wv-toast').textContent).toBe('Same letter — no swap used')
    expect(stored().left).toBe(9)

    // Again before the note goes: it stays its full 1.8 s from now.
    await tick(1_000)
    for (const i of pair) await press(tile(i))
    await tick(1_000)
    expect(host.querySelector('.wv-toast')).not.toBeNull()
    await tick(800)
    expect(host.querySelector('.wv-toast')).toBeNull()
  })
})

describe('the end of a Weave game', () => {
  it('a win moves focus to the result, then says how it went', async () => {
    await win()
    expect(saveResult).toHaveBeenCalledWith({ game: 'weave', puzzleDate: TODAY, completed: true, score: 4, swaps_used: MAX_SWAPS - 4 })
    expect(document.activeElement).toBe(result())
    expect(resultTitle()).toContain('Woven!')
    expect(result().querySelector('[role="img"]').getAttribute('aria-label')).toBe('4 stars out of 5')
    // Said once the focus speech has begun: with it, it would be cut off.
    expect(live()).not.toContain('Solved')
    await tick(200)
    expect(live()).toBe('Solved in 11 swaps! 4 stars.')
    for (const i of ACTIVE) expect(tile(i).getAttribute('aria-disabled')).toBe('true')
  })

  it('a loss moves focus to the result, which gives the words; the tiles read as the answer', async () => {
    await lose()
    expect(saveResult).toHaveBeenCalledWith({ game: 'weave', puzzleDate: TODAY, completed: false, score: 0, swaps_used: MAX_SWAPS })
    expect(document.activeElement).toBe(result())
    expect(resultTitle()).toBe('So close!')
    expect(result().textContent).toContain(words.join(' · '))
    await tick(200)
    expect(live()).toBe('Out of swaps. The answer is shown.')
    for (const i of ACTIVE) {
      expect(tile(i).getAttribute('aria-label')).toBe(nameOf(i, solution[i], 'answer'))
      expect(tile(i).getAttribute('aria-disabled')).toBe('true')
    }
  })

  it.each([['won', () => win()], ['lost', () => lose()]])('a reload of a %s board leaves focus alone and says nothing', async (_, finish) => {
    await finish()
    await reload()
    await tick(1000)
    expect(result()).not.toBeNull()
    expect(document.activeElement).toBe(document.body)
    expect(live()).toBe('')
    expect(saveResult).toHaveBeenCalledTimes(1)
  })

  it('never takes focus out of the open Archive', async () => {
    saveBoard(ALMOST, 5)
    await mount()
    await press(host.querySelector('button[aria-label="Archive"]'))
    const dialog = host.querySelector('[role="dialog"]')
    const inDialog = document.activeElement
    expect(dialog.contains(inDialog)).toBe(true)
    // The last swap lands behind it (a drag let go after the Archive opened).
    for (const i of LAST_PAIR) await act(async () => { tile(i).click() })
    expect(resultTitle()).toContain('Woven!')
    expect(document.activeElement).toBe(inDialog)
  })
})

describe('the toast', () => {
  it('slides in on the page’s centre: its entrance keeps the -50% shift throughout', async () => {
    await mount()
    const styles = [...host.querySelectorAll('style')].map(el => el.textContent).join('\n')
    const entrance = styles.match(/\.wv-toast\{[^}]*animation:(\w+)/)[1]
    const steps = styles.match(new RegExp(`@keyframes ${entrance}\\{(.*)\\}`))[1].match(/transform:[^;}]+/g)
    expect(steps).toHaveLength(2)
    for (const step of steps) expect(step).toMatch(/^transform:translate\(-50%,/)
  })
})
