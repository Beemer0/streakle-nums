// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { StrictMode, act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { generatePuzzle, boardCells, cellsOf, cellKey, hiddenCells, HINT_SECONDS, BOARD_WORDS } from './scramble/engine'
import { readFileSync } from 'node:fs'

// Scramble for keyboard and screen-reader users: Enter on a focused control
// activates that control (typing or tapping a word and pressing Enter still
// submits it), a tile used by Enter keeps a full-strength focus ring, and the
// board — aria-hidden cells — reads as a list naming each word ("word 3"),
// its length, the letters showing in it and its crossings, kept up to date
// by finds and hints, which name words the same way.
const { saveResult } = vi.hoisted(() => ({ saveResult: vi.fn() }))
vi.mock('./saveResult', () => ({ saveResult }))
// The player's streak (none unless a test sets one).
const streakNow = vi.hoisted(() => ({ days: 0 }))
vi.mock('./useStreak', () => ({ useStreak: () => ({ streak: streakNow.days, loading: false }) }))

// The Archive reads find no history; nobody belongs to a pool.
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

// Node 25's own (method-less, without --localstorage-file) localStorage
// shadows happy-dom's, so give the page a working in-memory one.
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

// The site's tokens (Vitest stubs CSS imports, so read the file; a literal
// new URL(…, import.meta.url) would be rewritten to a served URL), loaded so
// computed colours resolve as they do on the page.
const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const indexCss = source('index.css')
const tokens = document.createElement('style')
tokens.textContent = indexCss
document.head.appendChild(tokens)

const { default: ScrambleGame } = await import('./Scramble.jsx')

const TODAY = '2026-10-21'
const USER = { id: 'u-1', email: 'player@example.com', user_metadata: {} }
const PZ = generatePuzzle(TODAY)
const CELLS = boardCells(PZ)
const ROOT = PZ.words[0] // the root goes first; every other word crosses something
// The words in the chips' order: shortest first, then board order. A word's
// place in it is its spoken name, "word N".
const CHIP_ORDER = PZ.words.map((w, i) => i).sort((a, b) => PZ.words[a].length - PZ.words[b].length || a - b)
const SHORTEST = PZ.words[CHIP_ORDER[0]]
const num = (i) => CHIP_ORDER.indexOf(i) + 1

const keysOf = (i) => cellsOf(PZ.placements[i]).map(([r, c]) => cellKey(r, c))
// How a word should read: its showing letters, "blank" for the rest.
const pattern = (i, shown) => keysOf(i).map(k => (shown.has(k) ? CELLS.get(k).ch : 'blank')).join(' ')
// Where it crosses the others: " Letter 2 crosses word 6, letter 4 crosses word 5."
function crossings(i) {
  const parts = keysOf(i).flatMap((k, n) => CELLS.get(k).words.filter(j => j !== i).map(j => `letter ${n + 1} crosses word ${num(j)}`))
  return parts.length ? ` ${parts.join(', ').replace(/^l/, 'L')}.` : ''
}
// A word's line in the board list, before it is found.
const listed = (i, shown) => (keysOf(i).some(k => shown.has(k))
  ? `Word ${num(i)}, ${PZ.words[i].length} letters: ${pattern(i, shown)}.${crossings(i)}`
  : `Word ${num(i)}, ${PZ.words[i].length} letters, none showing.${crossings(i)}`)

let host, root
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 21, 12))
  saveResult.mockClear()
  streakNow.days = 0
  localStorage.clear()
})
afterEach(() => {
  if (root) { act(() => root.unmount()); host.remove(); root = null }
  delete document.visibilityState // back to the document's own (see setVisibility)
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function mount() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<AuthContext.Provider value={{ user: USER, signOut() {} }}><ScrambleGame /></AuthContext.Provider>)
  })
}

// el.click() is a keyboard-style activation (detail 0); a mouse or touch
// click has detail 1.
const click = (el) => act(async () => { el.click() })
const pointerClick = (el) => act(async () => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
})
// A physical key press: the browser sends keydown to whatever has focus.
const press = (key) => act(async () => {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  ;(document.activeElement ?? document.body).dispatchEvent(ev)
  return ev
})
async function type(letters) { for (const key of letters) await press(key) }
// Enter as a browser handles it: the page's keydown listeners first, then
// (unless one prevented it) the focused control activates.
async function pressEnter() {
  const focused = document.activeElement
  const enter = await press('Enter')
  if (!enter.defaultPrevented && focused instanceof HTMLElement && focused.matches('button, a[href], [role="switch"]')) await click(focused)
  return enter
}
async function enterOn(el) {
  await act(async () => { el.focus() })
  return pressEnter()
}

// useAnnouncer-style live region: a zero-width space toggles on every other message.
const ZWSP = String.fromCharCode(0x200b)
const live = () => host.querySelector('.sc-sr-only[aria-live]').textContent.split(ZWSP).join('')
// The text a screen reader can reach: everything outside aria-hidden subtrees.
function readable(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE || node.getAttribute('aria-hidden') === 'true') return ''
  return [...node.childNodes].map(readable).join('')
}
// The page's own <style> text (happy-dom applies no animations or media queries).
const styles = () => [...host.querySelectorAll('style')].map(el => el.textContent).join('\n')
const spokenGuess = () => readable(host.querySelector('.sc-guess[role="status"]'))
const boardList = () => [...host.querySelectorAll('ul[aria-label="Board"] > li')].map(li => li.textContent)
const tile = (ch) => host.querySelector(`.sc-rack button[aria-label="Add ${ch}"]`)
const named = (label) => host.querySelector(`button[aria-label="${label}"]`)
const textButton = (text) => [...host.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(text))

// Makes the next hint reveal `key` (the page picks hidden[floor(random * n)]).
function aimHint(pz, key, shown) {
  const hidden = hiddenCells(pz, shown)
  const idx = hidden.indexOf(key)
  vi.spyOn(Math, 'random').mockReturnValue((idx + 0.5) / hidden.length)
}
async function hintAt(key, shown, pz = PZ) {
  aimHint(pz, key, shown)
  await click(textButton('💡 Hint'))
  vi.restoreAllMocks()
}

// WCAG relative luminance and contrast, from the palette's hex tokens.
const token = (name) => indexCss.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))[1]
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('Enter on a focused control', () => {
  it('Tab and Enter on the letter tiles spell a word, and Enter on the Enter button submits it', async () => {
    await mount()
    for (const [k, ch] of [...SHORTEST].entries()) {
      const enter = await enterOn(tile(ch))
      expect(enter.defaultPrevented).toBe(false)
      expect(spokenGuess()).toBe(`Your word: ${SHORTEST.slice(0, k + 1).split('').join(' ')}`)
    }
    expect(live()).toBe('')
    const enter = await enterOn(textButton('Enter'))
    expect(enter.defaultPrevented).toBe(false)
    expect(live()).toBe(`${SHORTEST} (word 1) found! 1 of ${BOARD_WORDS}.`)
  })

  it('Enter on ⌫ deletes a letter and Enter on Hint gives a hint, with a guess pending', async () => {
    await mount()
    await type(ROOT.slice(0, 2))
    expect(spokenGuess()).toBe(`Your word: ${ROOT[0]} ${ROOT[1]}`)

    const back = await enterOn(named('Delete last letter'))
    expect(back.defaultPrevented).toBe(false)
    expect(spokenGuess()).toBe(`Your word: ${ROOT[0]}`)
    expect(live()).toBe('')

    const hint = await enterOn(textButton('💡 Hint'))
    expect(hint.defaultPrevented).toBe(false)
    expect(live()).toMatch(/^Hint: [A-Z][.,] /)
  })

  it('Enter on the high-contrast switch toggles it and keeps the guess', async () => {
    await mount()
    await click(named('How to play'))
    await type(ROOT.slice(0, 2))
    const sw = host.querySelector('[role="switch"]')
    expect(sw.getAttribute('aria-checked')).toBe('false')
    const enter = await enterOn(sw)
    expect(enter.defaultPrevented).toBe(false)
    expect(sw.getAttribute('aria-checked')).toBe('true')
    expect(spokenGuess()).toBe(`Your word: ${ROOT[0]} ${ROOT[1]}`)
    expect(live()).toBe('')
  })

  it('typing a word after using a button hands Enter back to the guess', async () => {
    await mount()
    const shuffle = named('Shuffle letters')
    await enterOn(shuffle)
    expect(document.activeElement).toBe(shuffle)
    await type(SHORTEST)
    expect(document.activeElement).not.toBe(shuffle)
    const enter = await press('Enter')
    expect(enter.defaultPrevented).toBe(true)
    expect(live()).toBe(`${SHORTEST} (word 1) found! 1 of ${BOARD_WORDS}.`)
  })

  // Some clicks focus the button pressed (then the page drops it); others
  // leave focus where it was — on a control reached by Tab, say.
  it.each([
    ['the tap focuses each tile', true],
    ['the tap leaves focus on Hint', false],
  ])('tapping a word with a pointer hands Enter back to the guess: %s', async (_, focusesTile) => {
    await mount()
    const hintButton = textButton('💡 Hint')
    await act(async () => { hintButton.focus() })
    for (const ch of SHORTEST) {
      const t = tile(ch)
      if (focusesTile) await act(async () => { t.focus() })
      await pointerClick(t)
    }
    expect(spokenGuess()).toBe(`Your word: ${SHORTEST.split('').join(' ')}`)
    expect(document.activeElement).not.toBe(hintButton)
    const enter = await pressEnter()
    expect(enter.defaultPrevented).toBe(true)
    // The word went in; no hint (and no +30 s) was taken instead.
    expect(live()).toBe(`${SHORTEST} (word 1) found! 1 of ${BOARD_WORDS}.`)
    expect(host.querySelector('[role="timer"]').getAttribute('aria-label')).toBe('Time 0:00')
  })
})

// The open account menu keeps its keys (Tab, Enter, Escape): typing there
// neither pulls focus out of it nor reaches the guess.
describe('keys pressed in the open account menu', () => {
  const avatar = () => named('Account menu')
  const signOut = () => textButton('Sign out')
  const typedTwo = () => `Your word: ${ROOT[0]} ${ROOT[1]}`
  async function openMenu() {
    await act(async () => { avatar().focus() })
    await click(avatar())
    expect(avatar().getAttribute('aria-expanded')).toBe('true')
  }

  it.each([
    ['Sign out', () => signOut()],
    ['the avatar', () => avatar()],
  ])('a letter typed on %s keeps focus there and stays out of the guess', async (_, target) => {
    await mount()
    await type(ROOT.slice(0, 2))
    await openMenu()
    await act(async () => { target().focus() })
    const letter = await press(ROOT[2])
    expect(letter.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(target())
    expect(avatar().getAttribute('aria-expanded')).toBe('true')
    expect(spokenGuess()).toBe(typedTwo())
  })

  it('Backspace leaves the guess alone, and Escape closes the menu onto the avatar without clearing it', async () => {
    await mount()
    await type(ROOT.slice(0, 2))
    await openMenu()
    await act(async () => { signOut().focus() })

    const back = await press('Backspace')
    expect(back.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(signOut())
    expect(spokenGuess()).toBe(typedTwo())

    await press('Escape')
    expect(avatar().getAttribute('aria-expanded')).toBe('false')
    expect(signOut()).toBeUndefined()
    expect(document.activeElement).toBe(avatar())
    expect(spokenGuess()).toBe(typedTwo())
  })

  it('with the menu closed, a letter typed on the avatar still drops its focus and types', async () => {
    await mount()
    await act(async () => { avatar().focus() })
    await type(ROOT.slice(0, 2))
    expect(document.activeElement).not.toBe(avatar())
    expect(avatar().getAttribute('aria-expanded')).toBe('false')
    expect(spokenGuess()).toBe(typedTwo())
  })
})

describe('a letter tile used by Enter', () => {
  it('keeps focus, and its focus ring stays at full strength (3:1 on the page)', async () => {
    await mount()
    const t = tile(SHORTEST[0])
    await enterOn(t)
    expect(document.activeElement).toBe(t)
    expect(t.getAttribute('aria-label')).toBe(`${SHORTEST[0]}, used`)
    expect(t.classList.contains('sc-tile-used')).toBe(true)
    // Opacity on the tile (or anything around it) fades its outline too.
    for (let el = t; el; el = el.parentElement) expect(Number(getComputedStyle(el).opacity || 1)).toBe(1)
    // It dims through its colours instead, from the palette's tokens…
    const rgb = (name) => indexCss.match(new RegExp(`${name}:\\s*([0-9, ]+);`))[1].split(',').map(Number)
    const channels = (css) => css.match(/rgba?\(([^)]*)\)/)[1].split(',').map(Number)
    expect(channels(getComputedStyle(t).color)).toEqual([...rgb('--ink-rgb'), 0.18])
    expect(channels(getComputedStyle(t).borderTopColor)).toEqual([...rgb('--gold-rgb'), 0.18])
    // …and its ring is a solid 2px of --ink, 3:1+ on the page's --bg.
    const ring = getComputedStyle(t)
    expect(ring.outlineStyle).toBe('solid')
    expect(parseFloat(ring.outlineWidth)).toBeGreaterThanOrEqual(2)
    expect(ring.outlineColor.toUpperCase()).toBe(token('--ink').toUpperCase())
    expect(contrast(ring.outlineColor, token('--bg'))).toBeGreaterThanOrEqual(3)
  })
})

describe('the board for screen readers', () => {
  it('hides the visual cells and lists every word by name, length and crossings, shortest first', async () => {
    await mount()
    expect(host.querySelector('.sc-board').getAttribute('aria-hidden')).toBe('true')
    expect(boardList()).toEqual(CHIP_ORDER.map(i => listed(i, new Set())))
  })

  it('reads a found word, and the letters it fills into the words that cross it', async () => {
    await mount()
    await type(ROOT)
    await press('Enter')
    const shown = new Set(keysOf(0))
    expect(boardList()).toEqual(CHIP_ORDER.map(i => (i === 0 ? `Word ${num(0)}: ${ROOT}, found` : listed(i, shown))))
    // The root crosses other words, so some of them now show a letter.
    expect(boardList().filter(t => /: [^.]*\b[A-Z]\b/.test(t)).length).toBeGreaterThan(0)
  })

  it('a hint names each word its letter lands in, with that word’s new pattern', async () => {
    await mount()
    // A crossing cell: the hint shows its letter in two words at once.
    const [key, cell] = [...CELLS].find(([, c]) => c.words.length === 2)
    await hintAt(key, new Set())
    const shown = new Set([key])
    const [a, b] = [...cell.words].sort((x, y) => num(x) - num(y))
    expect(live()).toBe(`Hint: ${cell.ch}, shared by words ${num(a)} and ${num(b)}. ` +
      `Word ${num(a)} now reads ${pattern(a, shown)}. Word ${num(b)} now reads ${pattern(b, shown)}. ${HINT_SECONDS} seconds added.`)
    expect(live()).not.toMatch(/row \d|column \d/)
    expect(boardList()[num(a) - 1]).toBe(listed(a, shown))
  })

  it('a hint that fills in a word says so, and the list then reads it as found', async () => {
    await mount()
    const target = CHIP_ORDER[0]
    const shown = new Set()
    for (const key of keysOf(target)) {
      await hintAt(key, shown)
      shown.add(key)
    }
    expect(live()).toContain(`That completes ${PZ.words[target]} (word 1).`)
    expect(boardList()[0]).toBe(`Word 1: ${PZ.words[target]}, found`)
  })

  it('a find that completes a crossing word names that word too', async () => {
    await mount()
    // Hint every letter of a word crossing the root except the shared one;
    // finding the root then fills it in.
    const other = CHIP_ORDER.find(i => i !== 0 && keysOf(i).some(k => keysOf(0).includes(k)))
    const shown = new Set()
    for (const key of keysOf(other).filter(k => !keysOf(0).includes(k))) {
      await hintAt(key, shown)
      shown.add(key)
    }
    await type(ROOT)
    await press('Enter')
    expect(live()).toBe(`${ROOT} (word ${num(0)}) found! That also completes ${PZ.words[other]} (word ${num(other)}). 2 of ${BOARD_WORDS}.`)
  })
})

// On a phone the CSS sizes the cells from the visible height too, using the
// board's shape (layout itself is checked in a real browser; happy-dom has
// none). The streak arrives after the board, so it sits on the date line,
// where it costs the board no height (DateLine).
describe('fitting the board on a phone', () => {
  const board = () => host.querySelector('.sc-board')
  const dateLine = () => host.querySelector('.gs-date')

  it('the board carries its rows and columns', async () => {
    await mount()
    expect(board().style.getPropertyValue('--sc-rows')).toBe(String(PZ.rows))
    expect(board().style.getPropertyValue('--sc-cols')).toBe(String(PZ.cols))
    expect(dateLine().textContent).not.toContain('streak')
  })

  it('a streak shares the date line, leaving the chips and the timer their row', async () => {
    streakNow.days = 12
    await mount()
    expect(readable(dateLine()).replace(/\s+/g, ' ').trim()).toBe('October 21, 2026, 12 day streak')
    const status = host.querySelector('.sc-status')
    expect(status.textContent).not.toContain('streak')
    expect(status.querySelector('[role="img"]').getAttribute('aria-label')).toBe(`0 of ${BOARD_WORDS} words found; still to find: ${CHIP_ORDER.map(i => PZ.words[i].length).join(', ')} letters`)
    expect(status.querySelector('[role="timer"]').getAttribute('aria-label')).toBe('Time 0:00')
  })
})

// 2026-10-22 has three 5-letter words, two pairs of them crossing: lengths
// alone can't tell them apart.
describe('words of the same length (2026-10-22)', () => {
  const PZ22 = generatePuzzle('2026-10-22')
  beforeEach(() => { vi.setSystemTime(new Date(2026, 9, 22, 12)) })

  it('the board list names each word, so no two lines read the same', async () => {
    expect(PZ22.words).toEqual(['CAPSULE', 'SPACE', 'LAPSE', 'SCALE', 'CLUE', 'CASE'])
    await mount()
    expect(boardList()).toEqual([
      'Word 1, 4 letters, none showing. Letter 2 crosses word 6, letter 4 crosses word 5.',
      'Word 2, 4 letters, none showing. Letter 4 crosses word 4.',
      'Word 3, 5 letters, none showing. Letter 1 crosses word 6, letter 3 crosses word 5.',
      'Word 4, 5 letters, none showing. Letter 2 crosses word 6, letter 4 crosses word 5, letter 5 crosses word 2.',
      'Word 5, 5 letters, none showing. Letter 1 crosses word 4, letter 3 crosses word 3, letter 5 crosses word 1.',
      'Word 6, 7 letters, none showing. Letter 2 crosses word 4, letter 4 crosses word 3, letter 6 crosses word 1.',
    ])
  })

  it('a hint on a letter two 5-letter words share names both words and says they share it', async () => {
    await mount()
    // The A where SPACE (word 3) crosses SCALE (word 5).
    await hintAt('5,3', new Set(), PZ22)
    expect(live()).toBe('Hint: A, shared by words 3 and 5. Word 3 now reads blank blank A blank blank. ' +
      `Word 5 now reads blank blank A blank blank. ${HINT_SECONDS} seconds added.`)
    const list = boardList()
    expect(list[2]).toBe('Word 3, 5 letters: blank blank A blank blank. Letter 1 crosses word 6, letter 3 crosses word 5.')
    expect(list[4]).toBe('Word 5, 5 letters: blank blank A blank blank. Letter 1 crosses word 4, letter 3 crosses word 3, letter 5 crosses word 1.')
    expect(new Set(list).size).toBe(list.length)
  })

  it('a hint in one word names it; a find names the word found', async () => {
    await mount()
    // CLUE's U crosses nothing.
    await hintAt('7,2', new Set(), PZ22)
    expect(live()).toBe(`Hint: U. Word 1 now reads blank blank U blank. ${HINT_SECONDS} seconds added.`)
    await type('SCALE')
    await press('Enter')
    expect(live()).toBe(`SCALE (word 5) found! 1 of ${BOARD_WORDS}.`)
    expect(boardList()[4]).toBe('Word 5: SCALE, found')
  })
})

// Phone cells are 13–18px bold, so their letters need the 4.5:1 of normal
// text, not large text's 3:1.
describe('text contrast on the board and around it', () => {
  // The colour a custom property ends at, following var() to a hex token.
  const resolve = (value) => {
    const name = value.match(/^var\((--[\w-]+)\)$/)?.[1]
    return name ? resolve(indexCss.match(new RegExp(`${name}:\\s*([^;]+);`))[1].trim()) : value
  }
  const ratio = (ink, fill) => contrast(resolve(ink), resolve(fill))

  it.each([['normal', '0'], ['high-contrast', '1']])('%s mode: found and hinted letters are 4.5:1 on their cells', async (_, hc) => {
    localStorage.setItem('streakle-hc', hc)
    await mount()
    // One hint away from the root's letters, then the root found.
    await hintAt([...CELLS.keys()].find(k => !keysOf(0).includes(k)), new Set())
    await type(ROOT)
    await press('Enter')

    const filled = [...host.querySelectorAll('.sc-cell')].filter(el => el.textContent)
    expect(new Set(filled.map(el => el.style.background)).size).toBe(2) // found, hinted
    for (const el of filled) {
      expect(ratio(el.style.color, el.style.background), `${el.style.color} on ${el.style.background}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('the chips, timer, guess, rack, Enter button and toast are 4.5:1 too', async () => {
    await mount()
    await type(ROOT)
    await press('Enter')
    const check = [...host.querySelectorAll('.sc-chip')].find(el => el.textContent === '✓')
    expect(ratio(check.style.color, 'var(--bg)')).toBeGreaterThanOrEqual(4.5)
    // The rest take their colours from the page's <style>; no fill = the page.
    const declared = (cls, prop) => styles().match(new RegExp(`\\.${cls}\\{(?:[^}]*;)?${prop}:([^;}]+)`))?.[1]
    for (const cls of ['sc-chip', 'sc-timer', 'sc-guess-tile', 'sc-tile', 'sc-ctl-primary', 'sc-toast']) {
      expect(ratio(declared(cls, 'color'), declared(cls, 'background') ?? 'var(--bg)'), cls).toBeGreaterThanOrEqual(4.5)
    }
  })
})

// happy-dom's page is always visible; this stands in for a tab switch.
async function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
}

const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms) })
const clock = () => host.querySelector('[role="timer"]').getAttribute('aria-label')
const saved = () => JSON.parse(localStorage.getItem('streakle-scramble'))
const page = (type) => act(async () => { window.dispatchEvent(new Event(type)) })

describe('the clock after the tab is hidden', () => {
  it('stops while the page is hidden and runs again when it is shown, without waiting for a letter', async () => {
    await mount()
    await type(ROOT.slice(0, 2))
    await tick(10_000)
    await setVisibility('hidden')
    // Hidden: the running time is folded in and saved, and the clock stops.
    expect(saved().acc).toBe(10_000)
    await tick(300_000)
    expect(clock()).toBe('Time 0:10')

    await setVisibility('visible')
    await tick(30_000)
    expect(clock()).toBe('Time 0:40')
    expect(spokenGuess()).toBe(`Your word: ${ROOT[0]} ${ROOT[1]}`)

    // Time on screen counts once, though a closing tab fires both of these.
    await setVisibility('hidden')
    await page('pagehide')
    expect(saved().acc).toBe(40_000)
  })

  it('runs again after a back/forward-cache return (pagehide, then pageshow)', async () => {
    await mount()
    await type(ROOT[0])
    await tick(5_000)
    await page('pagehide')
    await tick(60_000)
    await page('pageshow')
    await tick(5_000)
    expect(clock()).toBe('Time 0:10')
  })

  // The browser may freeze a page before React has rendered the pause, and
  // later thaw it straight into pageshow.
  it('runs again when the page is shown before its pause has rendered', async () => {
    await mount()
    await type(ROOT[0])
    await tick(5_000)
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'))
      vi.setSystemTime(Date.now() + 60_000)
      window.dispatchEvent(new Event('pageshow'))
    })
    await tick(5_000)
    expect(clock()).toBe('Time 0:10')
  })

  it('leaves alone a clock the player has not started, on a new board and after a reload', async () => {
    await mount()
    await setVisibility('hidden')
    await setVisibility('visible')
    await page('pageshow')
    await tick(20_000)
    expect(clock()).toBe('Time 0:00')

    await type(ROOT[0])
    await tick(5_000)
    act(() => root.unmount())
    host.remove()
    await mount()
    await setVisibility('hidden')
    await setVisibility('visible')
    await tick(20_000)
    expect(clock()).toBe('Time 0:05')
  })

  it('stays stopped on a finished board, and keeps the time it was saved with', async () => {
    await mount()
    await type(ROOT[0])
    await tick(5_000)
    await setVisibility('hidden')
    await tick(60_000)
    await setVisibility('visible')
    await tick(5_000)
    await press('Escape')
    for (const w of PZ.words) { await type(w); await press('Enter') }
    expect(saveResult).toHaveBeenCalledTimes(1)
    expect(saveResult.mock.calls[0][0]).toMatchObject({ completed: true, score: 10 })

    await setVisibility('hidden')
    await setVisibility('visible')
    await page('pageshow')
    await tick(20_000)
    expect(clock()).toBe('Time 0:10')
    expect(saved().acc).toBe(10_000)
  })

  // As in Mines, the open Archive does not stop the clock.
  it('comes back running under the open Archive too', async () => {
    await mount()
    await type(ROOT[0])
    await click(named('Archive'))
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    await tick(5_000)
    await setVisibility('hidden')
    await tick(60_000)
    await setVisibility('visible')
    await tick(5_000)
    expect(clock()).toBe('Time 0:10')
  })
})

// Two tabs on today's board share one checkpoint slot.
describe('a tab another tab has played past', () => {
  const ALL = PZ.words.map((_, i) => i)
  // What another tab leaves in the slot: by default, the board finished.
  const otherTab = (progress = {}) => {
    const cp = { v: 2, date: TODAY, sig: `${PZ.pool}:${PZ.words.join(',')}`, found: ALL, hinted: [], hints: 0, acc: 60_000, ...progress }
    localStorage.setItem('streakle-scramble', JSON.stringify(cp))
    return cp
  }
  const chips = () => host.querySelector('.sc-chips').getAttribute('aria-label')
  const result = () => host.querySelector('section.rc')

  it('shows the finished board when it is looked at again, and never writes its own over it', async () => {
    await mount()
    await type(ROOT[0])
    await tick(2_000)
    await setVisibility('hidden')
    const theirs = otherTab()

    await setVisibility('visible')
    expect(result()).not.toBeNull()
    expect(document.activeElement).toBe(result())
    await tick(5_000)
    expect(clock()).toBe('Time 1:00')
    await setVisibility('hidden')
    await page('pagehide')
    expect(saved()).toEqual(theirs)
    // The other tab saved the day; this one has nothing to add.
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('takes over a board still in play too, its clock stopped until the next letter', async () => {
    await mount()
    await type(ROOT[0])
    await setVisibility('hidden')
    const theirs = otherTab({ found: [0], hints: 0, acc: 20_000 })

    await setVisibility('visible')
    expect(chips()).toMatch(/^1 of 6 words found/)
    expect(host.querySelector('.sc-toast').textContent).toBe('Updated from your other tab')
    await tick(30_000)
    expect(clock()).toBe('Time 0:20')
    expect(saved()).toEqual(theirs)

    // From there it plays on as usual.
    await type(PZ.words[1])
    await tick(5_000)
    await press('Enter')
    expect(saved()).toMatchObject({ found: expect.arrayContaining([0, 1]) })
    await setVisibility('hidden')
    expect(saved().acc).toBe(25_000)
    await setVisibility('visible')
    await tick(5_000)
    expect(clock()).toBe('Time 0:30')
  })

  it('takes it over on a tab nobody had played in yet', async () => {
    await mount()
    otherTab()
    await setVisibility('hidden')
    await setVisibility('visible')
    expect(result()).not.toBeNull()
  })

  // Two windows side by side: this one was never hidden, so nothing told it.
  // A closing tab fires both events, the second before React has rendered.
  it('leaves the other tab’s board in the slot when it closes with its clock running', async () => {
    await mount()
    await type(ROOT[0])
    await tick(2_000)
    const theirs = otherTab()
    await act(async () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(saved()).toEqual(theirs)
    act(() => root.unmount())
    host.remove()
    root = null
    expect(saved()).toEqual(theirs)
  })

  it.each([
    ['a found word', async () => { await type(PZ.words[1]); await press('Enter') }],
    ['a hint', () => click(textButton(`💡 Hint (+${HINT_SECONDS}s)`))],
  ])('takes the other tab’s board instead of saving %s over it', async (_, move) => {
    await mount()
    await type(ROOT[0])
    await press('Escape')
    const theirs = otherTab({ found: [0], hinted: [], hints: 2, acc: 20_000 })
    await move()
    expect(saved()).toEqual(theirs)
    expect(chips()).toMatch(/^1 of 6 words found/)
    expect(host.querySelector('[aria-live="polite"].sc-sr-only').textContent).toContain('Updated from your other tab')
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('does not record a finish of its own over one already saved', async () => {
    await mount()
    for (const w of PZ.words.slice(0, -1)) { await type(w); await press('Enter') }
    expect(chips()).toMatch(/^5 of 6 words found/)
    const theirs = otherTab()
    await type(PZ.words.at(-1))
    await press('Enter')
    expect(saveResult).not.toHaveBeenCalled()
    expect(saved()).toEqual(theirs)
    expect(result()).not.toBeNull()
  })

  it('never takes focus out of the open Archive', async () => {
    await mount()
    await click(named('Archive'))
    await setVisibility('hidden')
    otherTab()
    await setVisibility('visible')
    expect(result()).not.toBeNull()
    expect(document.activeElement.closest('[role="dialog"]')).not.toBeNull()
  })

  it.each([
    ['another day’s board', () => otherTab({ date: '2026-10-20' })],
    ['a board it cannot read', () => localStorage.setItem('streakle-scramble', '{not json')],
    ['nothing', () => localStorage.removeItem('streakle-scramble')],
  ])('plays on when the slot holds %s', async (_, change) => {
    await mount()
    await type(ROOT[0])
    await tick(5_000)
    await setVisibility('hidden')
    change()
    await setVisibility('visible')
    await tick(5_000)
    expect(clock()).toBe('Time 0:10')
    await setVisibility('hidden')
    expect(saved()).toMatchObject({ date: TODAY, found: [], acc: 10_000 })
  })

  it('leaves an Archive replay alone', async () => {
    await mount()
    await click(named('Archive'))
    await tick(0)
    await click(host.querySelector('button[title="2026-10-18"]'))
    await tick(200)
    const replay = chips()
    const theirs = otherTab()
    await setVisibility('hidden')
    await setVisibility('visible')
    expect(host.textContent).toContain('October 18, 2026')
    expect(chips()).toBe(replay)
    expect(result()).toBeNull()
    expect(saved()).toEqual(theirs)
  })
})

describe('the toast', () => {
  it('slides in on the page’s centre: its entrance keeps the -50% shift throughout', async () => {
    await mount()
    const entrance = styles().match(/\.sc-toast\{[^}]*animation:(\w+)/)[1]
    const steps = styles().match(new RegExp(`@keyframes ${entrance}\\{(.*)\\}`))[1].match(/transform:[^;}]+/g)
    expect(steps).toHaveLength(2)
    for (const step of steps) expect(step).toMatch(/^transform:translate\(-50%,/)
  })
})

// As in Mines, the clock that was running when the player left today's board
// for a replay runs again as soon as they are back.
describe('the clock after an Archive replay', () => {
  const pickDay = async (date) => {
    await click(named('Archive'))
    await tick(0)
    await click(host.querySelector(`button[title="${date}"]`))
    await tick(200)
  }
  const otherTabPlays = () => localStorage.setItem('streakle-scramble', JSON.stringify({ ...saved(), found: [0], acc: 20_000 }))

  it('runs on at once, without waiting for a letter or a hint', async () => {
    await mount()
    await type(ROOT[0])
    await tick(5_000)
    await pickDay('2026-10-18')
    await tick(60_000) // the replay's time is its own
    await pickDay('2026-10-17') // by way of a second one
    await tick(60_000)
    const { acc } = saved()
    expect(acc).toBeGreaterThanOrEqual(5_000)
    expect(acc).toBeLessThan(6_000)

    await pickDay(TODAY)
    await tick(10_000)
    await setVisibility('hidden')
    expect(saved().acc).toBeGreaterThanOrEqual(acc + 10_000)
    expect(saved().acc).toBeLessThan(acc + 11_000)
    // And from there hiding and showing the page works as ever.
    const before = saved().acc
    await tick(60_000)
    await setVisibility('visible')
    await tick(5_000)
    await setVisibility('hidden')
    expect(saved().acc).toBe(before + 5_000)
  })

  it.each([
    ['nobody had started', async () => {}, 'Time 0:00'],
    ['reloaded and not touched since', async () => {
      await type(ROOT[0])
      await tick(5_000)
      act(() => root.unmount())
      host.remove()
      await mount()
    }, 'Time 0:05'],
    ['another tab has played on since', async () => { await type(ROOT[0]) }, 'Time 0:20', otherTabPlays],
  ])('stays stopped on a board %s', async (_, start, shown, meanwhile = () => {}) => {
    await mount()
    await start()
    await pickDay('2026-10-18')
    meanwhile()
    await pickDay(TODAY)
    await tick(20_000)
    expect(clock()).toBe(shown)
  })

  it('stays stopped on the new day’s board, picked past midnight', async () => {
    await mount()
    await type(ROOT[0])
    await pickDay('2026-10-18')
    vi.setSystemTime(new Date(2026, 9, 22, 0, 5))
    await pickDay('2026-10-22')
    expect(host.textContent).toContain('October 22, 2026')
    await tick(20_000)
    expect(clock()).toBe('Time 0:00')
  })

  it.each([
    ['finished', 6],
    ['half played', 2],
  ])('stays stopped on the new day’s board another tab has %s', async (_, words) => {
    const NEXT = '2026-10-22'
    const pz = generatePuzzle(NEXT)
    await mount()
    await type(ROOT[0])
    vi.setSystemTime(new Date(2026, 9, 22, 0, 5))
    const theirs = { v: 2, date: NEXT, sig: `${pz.pool}:${pz.words.join(',')}`, found: pz.words.map((_, i) => i).slice(0, words), hinted: [], hints: 0, acc: 100_000 }
    localStorage.setItem('streakle-scramble', JSON.stringify(theirs))
    await pickDay(NEXT)
    await tick(20_000)
    expect(clock()).toBe('Time 1:40')
    await setVisibility('hidden')
    expect(saved()).toEqual(theirs)
  })

  it('runs in development too, where React mounts every board twice', async () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    await act(async () => {
      root.render(<StrictMode><AuthContext.Provider value={{ user: USER, signOut() {} }}><ScrambleGame /></AuthContext.Provider></StrictMode>)
    })
    await type(ROOT[0])
    await pickDay('2026-10-18')
    await pickDay(TODAY)
    const before = saved().acc
    await tick(10_000)
    await setVisibility('hidden')
    expect(saved().acc).toBeGreaterThanOrEqual(before + 10_000)
  })
})
