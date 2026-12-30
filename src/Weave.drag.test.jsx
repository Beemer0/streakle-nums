// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { generatePuzzle, ACTIVE, MAX_SWAPS, SIZE, HOLE } from './weave/engine'

// Weave's pointer drag (F298). A touch (or pen) press is implicitly captured
// by the tile it went down on; once the press becomes a drag the grid takes
// the capture, so the browser fires lostpointercapture at that tile and it
// bubbles to the grid. That hand-over must not end the drag: only the grid
// losing the drag's own pointer may. happy-dom has no layout and no implicit
// capture, so the tests place the tiles on a 100px grid and fire the
// capture events the browser would.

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

// Node 25's own localStorage (no --localstorage-file, so no methods) shadows
// happy-dom's; each test gets a fresh in-memory one.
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

// happy-dom has no Web Animations; a swap FLIPs its two tiles with el.animate.
if (!Element.prototype.animate) Element.prototype.animate = () => ({ cancel() {} })

const { default: WeaveGame } = await import('./Weave.jsx')

const TODAY = '2026-10-26'
const USER = { id: 'u-1', email: 'player@example.com', user_metadata: {} }
const CELL_PX = 100

let host, root, captures
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 26, 12))
  saveResult.mockReset()
  vi.stubGlobal('localStorage', memoryStorage())
  // Tile i sits at row i/SIZE, column i%SIZE of a 100px grid. The dragged
  // tile has pointer-events: none, so its slot hit-tests as the grid.
  vi.spyOn(document, 'elementFromPoint').mockImplementation((x, y) => {
    const r = Math.floor(y / CELL_PX), c = Math.floor(x / CELL_PX)
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return null
    const el = host.querySelector(`[data-idx="${r * SIZE + c}"]`)
    return el && !el.classList.contains('wv-drag') ? el : grid()
  })
  const realRect = Element.prototype.getBoundingClientRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    if (!this.dataset?.idx) return realRect.call(this)
    const i = Number(this.dataset.idx), left = (i % SIZE) * CELL_PX, top = Math.floor(i / SIZE) * CELL_PX
    return { left, top, right: left + CELL_PX, bottom: top + CELL_PX, width: CELL_PX, height: CELL_PX, x: left, y: top }
  })
  captures = []
  vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(function (id) { captures.push({ el: this, id }) })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function mount() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<AuthContext.Provider value={{ user: USER, signOut() {} }}><WeaveGame /></AuthContext.Provider>)
  })
}

const tile = (i) => host.querySelector(`[data-idx="${i}"]`)
const grid = () => host.querySelector('.wv-grid')
const board = () => Array.from({ length: SIZE * SIZE }, (_, i) => tile(i)?.textContent ?? HOLE).join('')
const swapsLeft = () => host.textContent.match(/\d+ swaps? left/)?.[0]
const centre = (i) => ({ clientX: (i % SIZE) * CELL_PX + CELL_PX / 2, clientY: Math.floor(i / SIZE) * CELL_PX + CELL_PX / 2 })

// A pointer event as the browser fires it: `on` is where it is dispatched
// (the tile under the finger, or the element holding the capture).
const pointer = (type, on, init) => act(async () => {
  on.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, ...init }))
})
const click = (el) => act(async () => { el.click() })
const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms) })
// The touchmove a browser sends with each touch pointermove. Preventing it is
// what keeps the page from scrolling (the board's touch-action allows
// vertical pans); returns whether the page did.
async function touchmovePrevented(on) {
  const e = new Event('touchmove', { bubbles: true, cancelable: true })
  await act(async () => { on.dispatchEvent(e) })
  return e.defaultPrevented
}
const HOLD_MS = 250 // comfortably past Weave.jsx's hold

// Two movable tiles with different letters: swapping them spends a swap.
function pickPair(fits = () => true) {
  const { solution } = generatePuzzle(TODAY)
  const b = board()
  const wrong = ACTIVE.filter(i => b[i] !== solution[i])
  const [a, c] = wrong.flatMap(i => wrong.map(j => [i, j])).find(([i, j]) => i !== j && b[i] !== b[j] && fits(i, j))
  return [a, c]
}
// The second straight above the first, so the finger moves up.
const pickColumnPair = () => pickPair((i, j) => i % SIZE === j % SIZE && i > j)

// Presses `a` and drags past the threshold, ending over `a` itself: the grid
// takes the capture, and the browser moves a touch press's implicit capture
// off the tile (lostpointercapture at the tile, bubbling; gotpointercapture
// at the grid) before the next move.
async function startDrag(a, init = {}) {
  const from = centre(a)
  await pointer('pointerdown', tile(a), { ...from, ...init })
  await pointer('pointermove', tile(a), { clientX: from.clientX + 30, clientY: from.clientY, ...init })
  expect(captures.map(c => c.el)).toEqual([grid()])
  if ((init.pointerType ?? 'touch') !== 'mouse') {
    await pointer('lostpointercapture', tile(a), { ...init, buttons: 0 })
    await pointer('gotpointercapture', grid(), { ...init, buttons: 0 })
  }
}

describe('Weave pointer drag', () => {
  it('swaps two tiles with a touch drag, past the tile handing its capture to the grid', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    await startDrag(a)
    expect(tile(a).classList.contains('wv-drag')).toBe(true)

    await pointer('pointermove', grid(), centre(b))
    expect(tile(b).classList.contains('wv-over')).toBe(true)
    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
    await pointer('lostpointercapture', grid(), { buttons: 0 }) // capture ends with the press

    expect(board()[a]).toBe(before[b])
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
  })

  it('swaps with a pen drag the same way', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    await startDrag(a, { pointerType: 'pen' })
    await pointer('pointermove', grid(), { ...centre(b), pointerType: 'pen' })
    await pointer('pointerup', grid(), { ...centre(b), pointerType: 'pen', buttons: 0 })

    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
  })

  it('still swaps with a mouse drag (no implicit capture)', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    await startDrag(a, { pointerType: 'mouse' })
    await pointer('pointermove', grid(), { ...centre(b), pointerType: 'mouse' })
    await pointer('pointerup', grid(), { ...centre(b), pointerType: 'mouse', buttons: 0 })
    await click(tile(b)) // the click that follows a drag is not a tap

    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
    expect(host.querySelector('.wv-sel')).toBeNull()
  })

  it('ends the drag when the grid itself loses the capture: nothing is swapped', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    await startDrag(a)
    await pointer('pointermove', grid(), centre(b))
    expect(tile(b).classList.contains('wv-over')).toBe(true)

    // Something else took the pointer: the grid loses the drag's capture.
    await pointer('lostpointercapture', grid(), { buttons: 0 })
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
    expect(tile(b).classList.contains('wv-over')).toBe(false)

    await pointer('pointermove', tile(b), centre(b))
    await pointer('pointerup', tile(b), { ...centre(b), buttons: 0 })
    expect(board()).toBe(before)
    expect(swapsLeft()).toBe(`${MAX_SWAPS} swaps left`)
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
  })

  it('ends the drag on pointercancel: nothing is swapped', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    await startDrag(a)
    await pointer('pointermove', grid(), centre(b))
    await pointer('pointercancel', grid(), { ...centre(b), buttons: 0 })
    expect(tile(a).classList.contains('wv-drag')).toBe(false)

    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
    expect(board()).toBe(before)
    expect(swapsLeft()).toBe(`${MAX_SWAPS} swaps left`)
  })

  it("keeps a drag going through a second finger's press, lift, cancel and lost capture", async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    const other = ACTIVE.find(i => i !== a && i !== b)
    const second = { pointerId: 2, isPrimary: false }
    await startDrag(a)

    // The second finger is implicitly captured by the tile it lands on.
    await pointer('pointerdown', tile(other), { ...centre(other), ...second })
    await pointer('pointerup', tile(other), { ...centre(other), ...second, buttons: 0 })
    await pointer('lostpointercapture', tile(other), { ...second, buttons: 0 })
    await pointer('pointercancel', tile(other), { ...centre(other), ...second, buttons: 0 })
    expect(tile(a).classList.contains('wv-drag')).toBe(true)

    await pointer('pointermove', grid(), centre(b))
    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
  })

  // Past the threshold but released over its own slot, which hit-tests as the
  // grid while the tile is dragged. The browser may still fire its click (a
  // finger's tap slop is wider than DRAG_START_PX), which must not tap twice.
  it('treats a touch drag that lifts over its own slot as a tap', async () => {
    await mount()
    const [a] = pickPair()
    const before = board()
    const { clientX, clientY } = centre(a)
    await startDrag(a)
    await pointer('pointermove', grid(), { clientX: clientX + 12, clientY })
    await pointer('pointerup', grid(), { clientX: clientX + 12, clientY, buttons: 0 })
    await pointer('lostpointercapture', grid(), { buttons: 0 })
    await click(tile(a))

    expect(tile(a).getAttribute('aria-pressed')).toBe('true')
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
    expect(board()).toBe(before)
    expect(swapsLeft()).toBe(`${MAX_SWAPS} swaps left`)
  })

  it('treats a mouse drag that wanders off its slot and back as a tap', async () => {
    await mount()
    const [a] = pickPair()
    const { clientX, clientY } = centre(a)
    const mouse = { pointerType: 'mouse' }
    await startDrag(a, mouse)
    await pointer('pointermove', grid(), { ...mouse, clientX, clientY: clientY - CELL_PX })
    await pointer('pointermove', grid(), { ...mouse, clientX: clientX + 2, clientY })
    await pointer('pointerup', grid(), { ...mouse, clientX: clientX + 2, clientY, buttons: 0 })
    await click(tile(a))

    expect(tile(a).getAttribute('aria-pressed')).toBe('true')
    expect(swapsLeft()).toBe(`${MAX_SWAPS} swaps left`)
  })

  it('does nothing when a drag is dropped off the board', async () => {
    await mount()
    const [a] = pickPair()
    const before = board()
    await startDrag(a)
    const off = { clientX: centre(a).clientX, clientY: SIZE * CELL_PX + 20 }
    await pointer('pointermove', grid(), off)
    await pointer('pointerup', grid(), { ...off, buttons: 0 })
    await click(tile(a)) // the click that follows a drag is not a tap

    expect(board()).toBe(before)
    expect(swapsLeft()).toBe(`${MAX_SWAPS} swaps left`)
    expect(host.querySelector('.wv-sel')).toBeNull()
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
  })

  it('keeps a touch tap a tap: no capture taken, and its click selects then swaps', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    for (const i of [a, b]) {
      await pointer('pointerdown', tile(i), centre(i))
      await pointer('pointermove', tile(i), { clientX: centre(i).clientX + 3, clientY: centre(i).clientY })
      await pointer('pointerup', tile(i), { ...centre(i), buttons: 0 })
      await pointer('lostpointercapture', tile(i), { buttons: 0 }) // the implicit capture ends
      await click(tile(i))
      if (i === a) expect(tile(a).getAttribute('aria-pressed')).toBe('true')
    }
    expect(captures).toEqual([])
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
  })
})

// The board leaves vertical pans to the browser, so a phone can scroll the
// page from it. A press therefore drags at once only sideways; up or down it
// must first be held until the tile lifts. (That the browser then really
// scrolls, or doesn't, was checked in Chrome with touch events: happy-dom
// neither scrolls nor cancels pointers.)
describe('Weave touch: scrolling the page from the board (F258)', () => {
  const nothingSpent = (before) => {
    expect(board()).toBe(before)
    expect(swapsLeft()).toBe(`${MAX_SWAPS} swaps left`)
    expect(host.querySelector('.wv-drag')).toBeNull()
    expect(host.querySelector('.wv-over')).toBeNull()
  }
  const between = (a, b) => ({ clientX: centre(a).clientX, clientY: (centre(a).clientY + centre(b).clientY) / 2 })

  it('leaves vertical pans of the board to the browser', async () => {
    await mount()
    const sheet = [...host.querySelectorAll('style')].map(el => el.textContent).join('')
    expect(sheet.match(/\.wv-grid\{[^}]*touch-action:([^;}]+)/)[1]).toBe('pan-y')
  })

  it.each(['touch', 'pen'])('a quick vertical %s swipe never lifts a tile, and the browser cancelling it spends nothing', async (pointerType) => {
    await mount()
    const [a, b] = pickColumnPair()
    const before = board()
    await pointer('pointerdown', tile(a), { ...centre(a), pointerType })
    await pointer('pointermove', tile(a), { ...between(a, b), pointerType })
    expect(await touchmovePrevented(tile(a))).toBe(false)
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
    await pointer('pointercancel', tile(a), { pointerType, buttons: 0 })
    await tick(HOLD_MS)
    expect(captures).toEqual([])
    nothingSpent(before)
  })

  it('spends nothing even if the browser never cancels the swipe (a page with nothing to scroll)', async () => {
    await mount()
    const [a, b] = pickColumnPair()
    const before = board()
    await pointer('pointerdown', tile(a), centre(a))
    await pointer('pointermove', tile(a), between(a, b))
    await tick(HOLD_MS) // the finger rests mid-swipe: still a swipe
    // Turning sideways now is not a drag either.
    await pointer('pointermove', tile(a), { ...centre(b), clientX: centre(b).clientX + 60 })
    await pointer('pointermove', tile(a), centre(b))
    expect(await touchmovePrevented(tile(a))).toBe(false)
    await pointer('pointerup', tile(a), { ...centre(b), buttons: 0 })
    nothingSpent(before)
  })

  it('keeps the selected tile through a swipe', async () => {
    await mount()
    const [a, b] = pickColumnPair()
    const before = board()
    await click(tile(b))
    await pointer('pointerdown', tile(a), centre(a))
    await pointer('pointermove', tile(a), between(a, b))
    await pointer('pointercancel', tile(a), { buttons: 0 })
    expect(tile(b).getAttribute('aria-pressed')).toBe('true')
    nothingSpent(before)
  })

  it('swaps vertically once a short hold has lifted the tile, and stops the page scrolling under it', async () => {
    await mount()
    const [a, b] = pickColumnPair()
    const before = board()
    await pointer('pointerdown', tile(a), centre(a))
    await tick(100)
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
    expect(await touchmovePrevented(tile(a))).toBe(false)
    // A finger is never quite still: a few pixels don't undo the hold.
    await pointer('pointermove', tile(a), { clientX: centre(a).clientX + 2, clientY: centre(a).clientY - 4 })
    await tick(HOLD_MS - 100)
    expect(tile(a).classList.contains('wv-drag')).toBe(true)
    expect(captures).toEqual([{ el: grid(), id: 1 }])
    // Holding on asks for the browser's own menu, which would end the drag.
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    await act(async () => { tile(a).dispatchEvent(menu) })
    expect(menu.defaultPrevented).toBe(true)

    await pointer('lostpointercapture', tile(a), { buttons: 0 })
    await pointer('pointermove', grid(), between(a, b))
    expect(await touchmovePrevented(tile(a))).toBe(true)
    await pointer('pointermove', grid(), centre(b))
    expect(tile(b).classList.contains('wv-over')).toBe(true)
    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
    expect(board()[a]).toBe(before[b])
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
    // The page scrolls from the board again.
    expect(await touchmovePrevented(tile(a))).toBe(false)
  })

  it('a drag that starts sideways may then go up or down', async () => {
    await mount()
    const [a, b] = pickPair((i, j) => Math.floor(i / SIZE) > Math.floor(j / SIZE))
    const before = board()
    await startDrag(a)
    expect(await touchmovePrevented(tile(a))).toBe(true)
    await pointer('pointermove', grid(), centre(b))
    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
  })

  it('a slow tap that lifted the tile is still a tap, once', async () => {
    await mount()
    const [a, b] = pickPair()
    const before = board()
    for (const i of [a, b]) {
      await pointer('pointerdown', tile(i), centre(i))
      await tick(HOLD_MS)
      expect(tile(i).classList.contains('wv-drag')).toBe(true)
      await pointer('pointerup', grid(), { ...centre(i), buttons: 0 })
      await click(tile(i)) // the browser's own click for the same tap
      if (i === a) expect(tile(a).getAttribute('aria-pressed')).toBe('true')
      await tick(500)
    }
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
  })

  it.each([
    ['a tap', 'pointerup'],
    ['a cancelled press', 'pointercancel'],
  ])('never lifts a tile after %s has ended', async (_, end) => {
    await mount()
    const [a] = pickPair()
    const before = board()
    await pointer('pointerdown', tile(a), centre(a))
    await tick(100)
    await pointer(end, tile(a), { ...centre(a), buttons: 0 })
    await tick(HOLD_MS)
    expect(captures).toEqual([])
    nothingSpent(before)
  })

  // A finger that lands on a page still coasting from a fling is stopping it.
  describe('on a page still scrolling', () => {
    const scroll = () => act(async () => { window.dispatchEvent(new Event('scroll')) })

    it.each(['touch', 'pen'])('never lifts or swaps the tile a %s press stops it on, however long it rests', async (pointerType) => {
      await mount()
      const [a, b] = pickPair()
      const before = board()
      await click(tile(a)) // selected, so the next tile tapped would swap
      await scroll()
      await tick(50)
      await pointer('pointerdown', tile(b), { ...centre(b), pointerType })
      await tick(HOLD_MS)
      expect(tile(b).classList.contains('wv-drag')).toBe(false)
      await pointer('pointerup', tile(b), { ...centre(b), pointerType, buttons: 0 })
      expect(captures).toEqual([])
      nothingSpent(before)
      expect(tile(a).getAttribute('aria-pressed')).toBe('true')
    })

    it('drags as usual once it has come to rest', async () => {
      await mount()
      const [a, b] = pickPair()
      const before = board()
      await scroll()
      await tick(150)
      await startDrag(a)
      await pointer('pointermove', grid(), centre(b))
      await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
      expect(board()[b]).toBe(before[a])
    })

    it('still takes a click, and a mouse drag', async () => {
      await mount()
      const [a, b] = pickPair()
      const before = board()
      await scroll()
      await click(tile(a))
      expect(tile(a).getAttribute('aria-pressed')).toBe('true')
      await click(tile(a))
      await startDrag(a, { pointerType: 'mouse' })
      await pointer('pointermove', grid(), { ...centre(b), pointerType: 'mouse' })
      await pointer('pointerup', grid(), { ...centre(b), pointerType: 'mouse', buttons: 0 })
      expect(board()[b]).toBe(before[a])
    })
  })

  it('leaves the mouse as it was: vertical drags need no hold, and holding lifts nothing', async () => {
    await mount()
    const [a, b] = pickColumnPair()
    const before = board()
    const mouse = { pointerType: 'mouse' }
    await pointer('pointerdown', tile(a), { ...centre(a), ...mouse })
    await tick(HOLD_MS)
    expect(tile(a).classList.contains('wv-drag')).toBe(false)
    await pointer('pointermove', tile(a), { ...between(a, b), ...mouse })
    expect(tile(a).classList.contains('wv-drag')).toBe(true)
    await pointer('pointermove', grid(), { ...centre(b), ...mouse })
    await pointer('pointerup', grid(), { ...centre(b), ...mouse, buttons: 0 })
    expect(board()[b]).toBe(before[a])
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
  })

  it('says in How to play that a touch drag up or down needs a hold', async () => {
    await mount()
    await click(host.querySelector('button[aria-label="How to play"]'))
    expect(host.textContent).toContain('hold the tile a moment before dragging up or down')
  })
})

// Two tabs on today's board share its one slot, and the one played last holds
// the day: the other must show that board, never write its own back.
describe('Weave: a tab another tab has played past', () => {
  const KEY = 'streakle-weave'
  const { solution, start } = generatePuzzle(TODAY)
  const stored = () => JSON.parse(localStorage.getItem(KEY))
  const otherTab = (progress) => {
    const cp = { v: 1, date: TODAY, board: start, left: MAX_SWAPS, ...progress }
    localStorage.setItem(KEY, JSON.stringify(cp))
    return cp
  }
  const lookAgain = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  const drop = async (a, b) => {
    captures = []
    await startDrag(a)
    await pointer('pointermove', grid(), centre(b))
    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
  }
  const taps = async (a, b) => { await click(tile(a)); await click(tile(b)) }
  // A swap the other tab made, clear of the one tried here.
  const swapped = (b, i, j) => { const out = [...b]; [out[i], out[j]] = [out[j], out[i]]; return out.join('') }

  it.each([['a drag', drop], ['two taps', taps]])("shows the other tab's board instead of playing %s over it", async (_, play) => {
    await mount()
    const [a, b] = pickPair()
    const [c, d] = pickPair((i, j) => ![a, b].includes(i) && ![a, b].includes(j))
    const theirs = otherTab({ board: swapped(start, c, d), left: MAX_SWAPS - 1 })
    await play(a, b)
    expect(board()).toBe(theirs.board)
    expect(swapsLeft()).toBe(`${MAX_SWAPS - 1} swaps left`)
    expect(host.querySelector('.wv-toast').textContent).toBe('Updated from your other tab')
    expect(host.querySelector('.wv-drag, .wv-sel')).toBeNull()
    expect(stored()).toEqual(theirs)

    // From there it plays on as usual.
    await tick(1000)
    await play(a, b)
    expect(stored()).toEqual({ ...theirs, board: swapped(theirs.board, a, b), left: MAX_SWAPS - 2 })
  })

  it.each([
    ['won', { board: solution, left: 4 }, '🎉 Woven!'],
    ['lost', { left: 0 }, 'So close!'],
  ])('never reopens a day the other tab %s, nor saves it again', async (_, progress, outcome) => {
    await mount()
    const theirs = otherTab(progress)
    await taps(...pickPair())
    // Focus moves to the result: said with it, the note would be cut off.
    const spoken = () => host.querySelector('[aria-live="polite"]').textContent
    expect(host.querySelector('.wv-toast').textContent).toBe('Updated from your other tab')
    expect(spoken()).not.toContain('Updated')
    await tick(5000)
    expect(spoken()).toContain('Updated from your other tab')
    expect(host.querySelector('.rc-title').textContent).toBe(outcome)
    expect(document.activeElement).toBe(host.querySelector('section.rc'))
    expect(stored()).toEqual(theirs)
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('ends a drag the other board comes in under: no stuck tile, no swap', async () => {
    await mount()
    const [a, b] = pickPair()
    await startDrag(a)
    const theirs = otherTab({ board: swapped(start, a, b), left: MAX_SWAPS - 1 })
    await lookAgain()
    expect(host.querySelector('.wv-drag')).toBeNull()
    expect(await touchmovePrevented(grid())).toBe(false)
    await pointer('pointerup', grid(), { ...centre(b), buttons: 0 })
    expect(board()).toBe(theirs.board)
    expect(stored()).toEqual(theirs)
  })

  it("shows the other tab's board as soon as it is looked at again, with nothing selected", async () => {
    await mount()
    await click(tile(pickPair()[0]))
    const theirs = otherTab({ board: swapped(start, ...pickPair()), left: MAX_SWAPS - 1 })
    await lookAgain()
    expect(board()).toBe(theirs.board)
    expect(host.querySelector('.wv-sel')).toBeNull()
  })
})
