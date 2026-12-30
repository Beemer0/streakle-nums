// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { WORDS } from './words/bank'
import { getDailyWord } from './words/schedule'

// Today's Words board lives in a localStorage checkpoint, so a reload resumes
// it exactly: no refunded guesses, no revived finished game, no second save.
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

const { default: WordsGame } = await import('./Words.jsx')

// Each day's answer, from the page's own schedule.
const wordFor = (date) => getDailyWord(date).word
// The checkpoint names its answer by a 32-bit FNV-1a hash, in base 36.
const sigOf = (word) => {
  let h = 0x811c9dc5
  for (const ch of word) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  return h.toString(36)
}

const KEY = 'streakle-words'
const TODAY = '2026-10-21'
const YESTERDAY = '2026-10-20'
const PAST = '2026-10-18'
const USER = { id: 'u-1', email: 'player@example.com', user_metadata: {} }
const ANSWER = wordFor(TODAY)
const SIG = sigOf(ANSWER)
// Valid guesses that miss today's, yesterday's and the archive day's word.
const MISSES = ['CRANE', 'SLOTH', 'PIVOT', 'MUDDY', 'WHELK', 'JAZZY', 'FROWN', 'GLYPH']
  .filter(w => w !== ANSWER && w !== wordFor(YESTERDAY) && w !== wordFor(PAST))

let host, root
// The page loads its word list once the board has painted, which a player's
// has long done by their first guess. Have it in hand here too (the tests of
// the list itself, at the end, load the page afresh).
beforeAll(async () => {
  vi.useFakeTimers()
  await mount()
  await tick(100)
  await act(() => vi.dynamicImportSettled())
  unmount()
  vi.useRealTimers()
})
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 21, 12))
  saveResult.mockClear()
  localStorage.clear()
})
afterEach(() => {
  unmount()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function unmount() {
  if (!root) return
  act(() => root.unmount())
  host.remove()
  root = null
}
// `page`: a freshly loaded copy of the page (see loadPage), else the shared one.
async function mount(page = { Game: WordsGame, Auth: AuthContext }) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<page.Auth.Provider value={{ user: USER, signOut() {} }}><page.Game /></page.Auth.Provider>)
  })
}
// A reload: a fresh root, with localStorage kept.
async function reload() {
  unmount()
  await mount()
}

const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms) })
const click = (el) => act(async () => { el.click() })
const button = (label) => [...host.querySelectorAll('button')].find(el => el.textContent.trim().startsWith(label))
const ended = () => host.querySelector('.rc-title') !== null
const title = () => host.querySelector('.rc-title')?.textContent
const board = () => host.querySelector('.wd-board').outerHTML
const keyboard = () => host.querySelector('.wd-kb')?.outerHTML ?? null
const rowText = (r) => [...host.querySelectorAll('.wd-board > div')[r].children]
  .map(tile => tile.firstChild.firstChild.textContent).join('')
const saved = () => JSON.parse(localStorage.getItem(KEY))
const store = (value) => localStorage.setItem(KEY, typeof value === 'string' ? value : JSON.stringify(value))

async function submit(word) {
  for (const key of [...word, 'Enter']) {
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key })) })
  }
}
async function typeWord(word) {
  await submit(word)
  await tick(2000)
}

async function pickArchiveDay(date) {
  await click(host.querySelector('button[aria-label="Archive"]'))
  await tick(0)
  await click(host.querySelector(`button[title="${date}"]`))
  await tick(200)
}

// What the Share button would put on the clipboard.
async function shareText() {
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  await click(button('📋'))
  return writeText.mock.calls[0][0]
}

describe("Words: today's checkpoint", () => {
  it('resumes a reload mid-game exactly, with no guesses refunded', async () => {
    await mount()
    await typeWord(MISSES[0])
    await typeWord(MISSES[1])
    const before = { board: board(), keyboard: keyboard() }
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[0], MISSES[1]] })

    await reload()
    expect(board()).toBe(before.board)
    expect(keyboard()).toBe(before.keyboard)
    expect(ended()).toBe(false)

    // Only four rows are left: four more misses end the game.
    for (const w of MISSES.slice(2, 6)) await typeWord(w)
    expect(ended()).toBe(true)
    expect(title()).toBe('So close!')
    expect(saveResult).toHaveBeenCalledTimes(1)
    expect(saveResult).toHaveBeenCalledWith({ game: 'words', puzzleDate: TODAY, completed: false })
  })

  it('keeps a guess whose reveal a reload interrupted', async () => {
    await mount()
    await submit(MISSES[0])
    await tick(200) // the first tiles have flipped
    await reload()
    expect(rowText(0)).toBe(MISSES[0])
    expect(rowText(1)).toBe('')
    await typeWord(ANSWER)
    expect(title()).toBe('🎉 Got it in 2!')
  })

  it('saves a win as the guess lands, so a reload mid-reveal cannot lose it', async () => {
    await mount()
    await submit(ANSWER)
    expect(saveResult).toHaveBeenCalledWith({ game: 'words', puzzleDate: TODAY, completed: true })
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [ANSWER] })

    await tick(100)
    await reload()
    await tick(5000)
    expect(ended()).toBe(true)
    expect(title()).toBe('🎉 Got it in 1!')
    expect(saveResult).toHaveBeenCalledTimes(1)
  })

  it('saves a loss as the sixth guess lands', async () => {
    await mount()
    for (const w of MISSES.slice(0, 5)) await typeWord(w)
    expect(saveResult).not.toHaveBeenCalled()
    await submit(MISSES[5])
    expect(saveResult).toHaveBeenCalledWith({ game: 'words', puzzleDate: TODAY, completed: false })
    expect(saved().guesses).toEqual(MISSES.slice(0, 6))
  })

  it('restores a finished win as finished, with no confetti and no second save', async () => {
    await mount()
    await typeWord(MISSES[0])
    await typeWord(ANSWER)
    await tick(3000)
    const before = { board: board(), title: title(), share: await shareText() }
    expect(saveResult).toHaveBeenCalledTimes(1)
    saveResult.mockClear()

    await reload()
    expect(ended()).toBe(true)
    expect(title()).toBe(before.title)
    expect(title()).toBe('🎉 Got it in 2!')
    expect(board()).toBe(before.board)
    expect(keyboard()).toBeNull()
    expect(host.querySelector('[style*="confetti"]')).toBeNull()
    expect(host.textContent).toContain(ANSWER)
    expect(await shareText()).toBe(before.share)
    await tick(5000)
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('restores a finished loss as finished, with the answer and no second save', async () => {
    await mount()
    for (const w of MISSES.slice(0, 6)) await typeWord(w)
    await tick(4000)
    const before = { board: board(), share: await shareText() }
    expect(before.share).toContain('X/6')
    saveResult.mockClear()

    await reload()
    expect(ended()).toBe(true)
    expect(title()).toBe('So close!')
    expect(host.textContent).toContain("Today's word was")
    expect(host.textContent).toContain(ANSWER)
    expect(board()).toBe(before.board)
    expect(keyboard()).toBeNull()
    expect(await shareText()).toBe(before.share)
    await tick(5000)
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('an Archive replay neither reads nor writes the checkpoint', async () => {
    // Shaped for the archive day, so a replay that read it would restore it.
    store({ v: 1, date: PAST, sig: sigOf(wordFor(PAST)), guesses: [MISSES[0], MISSES[1]] })
    const kept = localStorage.getItem(KEY)
    await mount()
    await pickArchiveDay(PAST)
    expect(rowText(0)).toBe('')
    await typeWord(MISSES[2])
    await typeWord(wordFor(PAST))
    expect(ended()).toBe(true)
    expect(localStorage.getItem(KEY)).toBe(kept)
    expect(saveResult).not.toHaveBeenCalled()
  })

  it("leaves today's checkpoint alone during a replay and resumes it after", async () => {
    await mount()
    await typeWord(MISSES[0])
    await pickArchiveDay(PAST)
    expect(rowText(0)).toBe('')
    await typeWord(wordFor(PAST))
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[0]] })

    await pickArchiveDay(TODAY)
    expect(rowText(0)).toBe(MISSES[0])
    expect(ended()).toBe(false)
    await typeWord(ANSWER)
    expect(title()).toBe('🎉 Got it in 2!')
    expect(saveResult).toHaveBeenCalledTimes(1)
  })

  const BAD = [
    ['unparseable JSON', 'not json{'],
    ['null', 'null'],
    ['an array', '[]'],
    ['a string', '"CRANE"'],
    ['another version', { v: 2, date: TODAY, sig: SIG, guesses: ['CRANE'] }],
    ['no guesses', { v: 1, date: TODAY, sig: SIG }],
    ['guesses as a string', { v: 1, date: TODAY, sig: SIG, guesses: 'CRANE' }],
    ['a lower-case guess', { v: 1, date: TODAY, sig: SIG, guesses: ['crane'] }],
    ['a short guess', { v: 1, date: TODAY, sig: SIG, guesses: ['CRAN'] }],
    ['a non A-Z guess', { v: 1, date: TODAY, sig: SIG, guesses: ['CRANÉ'] }],
    ['a number', { v: 1, date: TODAY, sig: SIG, guesses: [12345] }],
    ['a null guess', { v: 1, date: TODAY, sig: SIG, guesses: [null] }],
    ['seven guesses', { v: 1, date: TODAY, sig: SIG, guesses: MISSES.slice(0, 7) }],
    ['a guess after the win', { v: 1, date: TODAY, sig: SIG, guesses: [ANSWER, 'CRANE'] }],
    ['no answer signature', { v: 1, date: TODAY, guesses: ['CRANE'] }],
    ["another day's answer signature", { v: 1, date: TODAY, sig: sigOf(wordFor(YESTERDAY)), guesses: ['CRANE'] }],
  ]
  it.each(BAD)('ignores a checkpoint with %s and starts fresh', async (_, value) => {
    store(value)
    await mount()
    expect(rowText(0)).toBe('')
    expect(keyboard()).not.toBeNull()
    expect(ended()).toBe(false)
    await typeWord(MISSES[0])
    expect(rowText(0)).toBe(MISSES[0])
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[0]] })
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('accepts a well-formed checkpoint', async () => {
    store({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[0]] })
    await mount()
    expect(rowText(0)).toBe(MISSES[0])
    expect(rowText(1)).toBe('')
    expect(ended()).toBe(false)
  })

  it('ignores a checkpoint dated another day', async () => {
    // Today's own answer, so only the date gives it away.
    store({ v: 1, date: YESTERDAY, sig: SIG, guesses: [ANSWER] })
    await mount()
    expect(ended()).toBe(false)
    expect(rowText(0)).toBe('')
  })

  // A build deployed mid-day that changed today's word (as adding a word did
  // under the old YYYYMMDD % length pick): the checkpoint was written against
  // the word the old build dealt, here the pick from a bank one word shorter.
  const STALE = WORDS[parseInt(TODAY.replace(/-/g, '')) % (WORDS.length - 1)].word
  it.each([
    ['mid-game', [MISSES[0]]],
    ['won', [MISSES[0], STALE]],
    ['lost', MISSES.slice(0, 6)],
  ])("drops today's %s checkpoint when the day's word changed under it", async (_, guesses) => {
    expect(STALE).not.toBe(ANSWER)
    expect(sigOf(STALE)).not.toBe(SIG)
    store({ v: 1, date: TODAY, sig: sigOf(STALE), guesses })
    await mount()
    expect(rowText(0)).toBe('')
    expect(keyboard()).not.toBeNull()
    expect(ended()).toBe(false)

    // The new word plays from scratch and the checkpoint now names it.
    await typeWord(MISSES[1])
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[1]] })
    expect(saveResult).not.toHaveBeenCalled()
  })

  it("starts the next day fresh after a board finished past midnight", async () => {
    vi.setSystemTime(new Date(2026, 9, 21, 23, 58))
    await mount()
    vi.setSystemTime(new Date(2026, 9, 22, 0, 2))
    await typeWord(ANSWER)
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [ANSWER] })
    await reload()
    expect(host.textContent).toContain('October 22, 2026')
    expect(ended()).toBe(false)
    expect(rowText(0)).toBe('')
  })

  it('plays on when storage throws', async () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('denied') })
    await mount()
    await typeWord(MISSES[0])
    await typeWord(ANSWER)
    expect(title()).toBe('🎉 Got it in 2!')
    expect(saveResult).toHaveBeenCalledTimes(1)
  })
})

describe('Words: the deciding guess locks input', () => {
  // The deciding row's reveal ends at 1.4 s; gameOver (and the result card)
  // lands 400 ms later on a win, 200 ms later on a loss. In between, the
  // keyboard is still on screen.
  const REVEAL = 4 * 150 + 800
  const win = async () => { await submit(ANSWER) }
  const sixthMiss = async () => {
    for (const w of MISSES.slice(0, 5)) await typeWord(w)
    await submit(MISSES[5])
  }
  it.each([
    ['a win', 'a miss', win, MISSES[6], 0, '🎉 Got it in 1!', true],
    ['a win', 'the answer again', win, ANSWER, 0, '🎉 Got it in 1!', true],
    ['the sixth miss', 'the answer', sixthMiss, ANSWER, 5, 'So close!', false],
    ['the sixth miss', 'another miss', sixthMiss, MISSES[6], 5, 'So close!', false],
  ])('after %s, ignores %s typed before the game ends', async (_, __, decide, typed, row, outcome, completed) => {
    await mount()
    await decide()
    const decided = rowText(row)
    await tick(REVEAL)
    expect(ended()).toBe(false)
    expect(keyboard()).not.toBeNull()
    const before = { board: board(), checkpoint: localStorage.getItem(KEY) }

    await submit(typed)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' })) })
    expect(board()).toBe(before.board)
    expect(localStorage.getItem(KEY)).toBe(before.checkpoint)
    expect(saveResult).toHaveBeenCalledTimes(1)

    await tick(3000)
    expect(title()).toBe(outcome)
    expect(rowText(row)).toBe(decided)
    expect(saveResult).toHaveBeenCalledTimes(1)
    expect(saveResult).toHaveBeenCalledWith({ game: 'words', puzzleDate: TODAY, completed })

    await reload()
    expect(title()).toBe(outcome)
    expect(rowText(row)).toBe(decided)
  })
})

describe('Words: a tab left open since yesterday', () => {
  it.each([
    ['mid-game', [MISSES[0], MISSES[1]], false],
    ['won', [MISSES[0], ANSWER], true],
  ])("never overwrites today's %s checkpoint, and still saves its own day", async (_, guesses, finished) => {
    // Today's board, played in another tab.
    const todays = JSON.stringify({ v: 1, date: TODAY, sig: SIG, guesses })
    store(todays)
    // This tab was dealt yesterday's board just before midnight and plays on after it.
    vi.setSystemTime(new Date(2026, 9, 20, 23, 58))
    await mount()
    expect(host.textContent).toContain('October 20, 2026')
    vi.setSystemTime(new Date(2026, 9, 21, 0, 2))

    await typeWord(MISSES[2])
    expect(rowText(0)).toBe(MISSES[2])
    expect(localStorage.getItem(KEY)).toBe(todays)
    await typeWord(wordFor(YESTERDAY))
    expect(title()).toBe('🎉 Got it in 2!')
    expect(saveResult).toHaveBeenCalledWith({ game: 'words', puzzleDate: YESTERDAY, completed: true })
    expect(localStorage.getItem(KEY)).toBe(todays)

    // Today's board still reloads as the other tab left it.
    saveResult.mockClear()
    await reload()
    expect(host.textContent).toContain('October 21, 2026')
    guesses.forEach((g, r) => expect(rowText(r)).toBe(g))
    expect(rowText(guesses.length)).toBe('')
    expect(ended()).toBe(finished)
    await tick(5000)
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('is not blocked by a checkpoint dated past the real today (a clock set ahead)', async () => {
    const TOMORROW = '2026-10-22'
    store({ v: 1, date: TOMORROW, sig: sigOf(wordFor(TOMORROW)), guesses: [MISSES[0]] })
    await mount()
    expect(rowText(0)).toBe('')
    await typeWord(MISSES[1])
    expect(saved()).toEqual({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[1]] })
  })
})

// The word list is a file of its own, loaded once the board has painted, so
// a guess can come before it (F186).
describe('Words: the word list', () => {
  const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
  const LIST = source('./validWords.txt')
  const FAILED = "Couldn't load the word list. Try again."
  let requests // the page's asks for the list, each answered by the test
  const answer = (respond) => act(async () => { respond(); await vi.dynamicImportSettled() })
  const arrives = (n = 0) => answer(() => requests[n].resolve({ default: LIST }))
  const fails = (n = 0) => answer(() => requests[n].reject(new Error('Failed to fetch dynamically imported module')))

  // A page load: the modules afresh, with no word list yet.
  async function loadPage() {
    vi.resetModules()
    requests = []
    vi.doMock('./validWords.txt?raw', () => new Promise((resolve, reject) => { requests = [...requests, { resolve, reject }] }))
    const { default: Game } = await import('./Words.jsx')
    const { AuthContext: Auth } = await import('./AuthContext')
    await mount({ Game, Auth })
  }
  // ...and its first frame, after which the page asks for the list.
  async function openPage() {
    await loadPage()
    await tick(100)
    await vi.waitFor(() => expect(requests).toHaveLength(1))
  }
  const press = (key) => act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key })) })
  const toast = () => [...host.querySelectorAll('div')].find(d => d.style.position === 'fixed' && d.style.top === '80px')?.textContent ?? null
  const live = () => host.querySelector('[aria-live="polite"]').textContent.replace(/\u200b/g, '')
  const spokenRow = (r) => host.querySelectorAll('ul[aria-label="Guesses"] > li')[r].textContent
  const spelled = (w) => w.split('').join(' ')
  const expectUnspent = (letters) => {
    expect(rowText(0)).toBe(letters)
    expect(rowText(1)).toBe('')
    expect(spokenRow(0)).toBe(`Guess 1: ${spelled(letters)}`)
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(saveResult).not.toHaveBeenCalled()
  }
  let log
  beforeEach(() => { log = vi.spyOn(console, 'error').mockImplementation(() => {}) })
  afterEach(() => {
    vi.doUnmock('./validWords.txt?raw')
    vi.resetModules()
  })

  it('asks for the list once, after the board has painted', async () => {
    await loadPage()
    expect(keyboard()).not.toBeNull()
    expect(requests).toHaveLength(0)
    await tick(100)
    await vi.waitFor(() => expect(requests).toHaveLength(1))
    await arrives()
    await pickArchiveDay(PAST) // another board, the same page
    await typeWord(MISSES[0])
    expect(rowText(0)).toBe(MISSES[0])
    expect(requests).toHaveLength(1)
  })

  it('leaves the list alone while a finished board is on show', async () => {
    store({ v: 1, date: TODAY, sig: SIG, guesses: [ANSWER] })
    await loadPage()
    await tick(5000)
    expect(ended()).toBe(true)
    expect(requests).toHaveLength(0)
  })

  it('holds a guess made before the list arrives, then plays it once', async () => {
    await openPage()
    await submit(MISSES[0])
    await tick(300)
    expect(toast()).toBeNull() // no flash when the list is about to arrive
    await tick(200)
    expect(toast()).toBe('Loading the word list…')
    expect(live()).toBe('Loading the word list…')
    await tick(2500)
    expect(toast()).toBeNull()
    expectUnspent(MISSES[0])

    // Impatient presses only say it again.
    await press('Enter')
    await press('Enter')
    expect(toast()).toBe('Loading the word list…')
    expect(live()).toBe('Loading the word list…')
    expectUnspent(MISSES[0])

    await arrives()
    expect(saved().guesses).toEqual([MISSES[0]])
    await tick(2000)
    expect(live()).toContain('5 guesses left.')
    expect(rowText(0)).toBe(MISSES[0])
    expect(rowText(1)).toBe('')
    expect(saved().guesses).toEqual([MISSES[0]])
    expect(requests).toHaveLength(1)
    await typeWord(MISSES[1])
    expect(saved().guesses).toEqual(MISSES.slice(0, 2))
  })

  it("drops a held guess when another tab's board takes over", async () => {
    await openPage()
    await submit(MISSES[0])
    const theirs = JSON.stringify({ v: 1, date: TODAY, sig: SIG, guesses: [MISSES[1]] })
    store(theirs)
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await arrives()
    await tick(2000)
    expect([0, 1].map(rowText)).toEqual([MISSES[1], ''])
    expect(localStorage.getItem(KEY)).toBe(theirs)
  })

  it('refuses a held guess that is not in the list, and keeps its letters', async () => {
    await openPage()
    await submit('QZXJV')
    await arrives()
    expect(toast()).toBe('Not a valid word!')
    expect(live()).toBe('Not a valid word!')
    expectUnspent('QZXJV')
  })

  it("never waits for the list with the day's answer", async () => {
    await openPage()
    await submit(ANSWER)
    expect(saveResult).toHaveBeenCalledWith({ game: 'words', puzzleDate: TODAY, completed: true })
    await fails()
    await tick(2000)
    expect(title()).toBe('🎉 Got it in 1!')
  })

  it('takes a held guess back when a letter is deleted', async () => {
    await openPage()
    await submit(MISSES[0])
    await press('Backspace')
    await arrives()
    await tick(2000)
    expectUnspent(MISSES[0].slice(0, -1))
    await press(MISSES[0].at(-1))
    await press('Enter')
    expect(saved().guesses).toEqual([MISSES[0]])
  })

  it('says so when the list fails to load, spends nothing, and asks again on the next submit', async () => {
    await openPage()
    await submit(MISSES[0])
    await fails()
    expect(toast()).toBe(FAILED)
    expect(live()).toBe(`${FAILED} No guess was used.`)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('Error loading the word list:', expect.any(Error))
    expectUnspent(MISSES[0])

    await press('Enter')
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expectUnspent(MISSES[0])
    await arrives(1)
    expect(saved().guesses).toEqual([MISSES[0]])
    expect(toast()).toBeNull() // the guess went through: nothing is still loading or failing
  })

  it('shows the failure for its full time, whatever message came just before it', async () => {
    await openPage()
    await submit(MISSES[0])
    await press('Enter')
    await tick(1700) // "Loading the word list…" has 100 ms left
    await fails()
    await tick(1500)
    expect(toast()).toBe(FAILED)
    await tick(2000)
    expect(toast()).toBeNull()
  })

  it('keeps quiet about a list that failed before any guess, and asks again for one', async () => {
    await openPage()
    await fails()
    expect(toast()).toBeNull()
    expect(live()).toBe('')
    await submit(MISSES[0])
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    await arrives(1)
    expect(saved().guesses).toEqual([MISSES[0]])
  })

  it('drops a held guess with its board when the date changes', async () => {
    await openPage()
    await submit(MISSES[0])
    await pickArchiveDay(PAST)
    await arrives()
    await tick(2000)
    expect(rowText(0)).toBe('')
    expect(live()).toBe('')
    await pickArchiveDay(TODAY)
    expect(rowText(0)).toBe('')
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it.each([['arrives', arrives], ['fails', fails]])('is safe to leave with a guess held, when the list then %s', async (_, settle) => {
    await openPage()
    await submit(MISSES[0])
    unmount()
    await settle()
    await tick(2000)
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(saveResult).not.toHaveBeenCalled()
  })

  it('leaves focus in the Archive when a held guess ends the game behind it', async () => {
    store({ v: 1, date: TODAY, sig: SIG, guesses: MISSES.slice(0, 5) })
    await openPage()
    await submit(MISSES[5])
    await click(host.querySelector('button[aria-label="Archive"]'))
    await tick(0)
    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog.contains(document.activeElement)).toBe(true)
    await arrives()
    await tick(3000)
    expect(title()).toBe('So close!')
    expect(dialog.contains(document.activeElement)).toBe(true)
    expect(live()).toContain(`The word was ${ANSWER}.`)
  })
})

// Two tabs on today's board share its one slot, and the one played last holds
// the day: the other must show that board, never write its own back.
describe('Words: a tab another tab has played past', () => {
  // What the other tab leaves in the slot.
  const otherTab = (guesses) => {
    const raw = JSON.stringify({ v: 1, date: TODAY, sig: SIG, guesses })
    store(raw)
    return raw
  }
  const lookAgain = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  const spoken = () => host.querySelector('.sr-only[aria-live]').textContent

  it.each([
    ['a miss', MISSES[2]],
    ['the answer', ANSWER],
  ])("shows the other tab's board instead of playing %s over it", async (_, word) => {
    await mount()
    await typeWord(MISSES[3])
    const theirs = otherTab([MISSES[3], MISSES[0], MISSES[1]])
    await typeWord(word)
    expect([0, 1, 2, 3].map(rowText)).toEqual([MISSES[3], MISSES[0], MISSES[1], ''])
    expect(spoken()).toContain('Updated from your other tab')
    expect(localStorage.getItem(KEY)).toBe(theirs)
    expect(saveResult).not.toHaveBeenCalled()

    // From there it plays on as usual.
    await typeWord(ANSWER)
    expect(title()).toBe('🎉 Got it in 4!')
    expect(saved().guesses).toEqual([MISSES[3], MISSES[0], MISSES[1], ANSWER])
    expect(saveResult).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['won', [MISSES[0], ANSWER], '🎉 Got it in 2!'],
    ['lost', MISSES.slice(0, 6), 'So close!'],
  ])('never reopens a day the other tab %s, nor saves it again', async (_, guesses, outcome) => {
    await mount()
    const theirs = otherTab(guesses)
    await typeWord(ANSWER)
    expect(title()).toBe(outcome)
    expect(document.activeElement).toBe(host.querySelector('section.rc'))
    expect(spoken()).toContain('Updated from your other tab')
    await typeWord(MISSES[7])
    await tick(5000)
    expect(localStorage.getItem(KEY)).toBe(theirs)
    expect(saveResult).not.toHaveBeenCalled()
  })

  it("shows the other tab's board as soon as it is looked at again", async () => {
    await mount()
    for (const key of 'CRA') await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key })) })
    otherTab([MISSES[0]])
    await lookAgain()
    expect([0, 1].map(rowText)).toEqual([MISSES[0], ''])
  })

  it('shows it just as a reload would, its colours and keys too, also on a page the Back button brings back', async () => {
    await mount()
    await typeWord(MISSES[3])
    otherTab([MISSES[3], MISSES[0], MISSES[1]])
    await act(async () => { window.dispatchEvent(new Event('pageshow')) })
    await tick(2000)
    const shown = { board: board(), keyboard: keyboard() }
    await reload()
    expect(shown).toEqual({ board: board(), keyboard: keyboard() })
  })

  it('lets a guess of its own finish turning over first', async () => {
    await mount()
    await submit(MISSES[0])
    await tick(300)
    const theirs = otherTab([MISSES[0], MISSES[1]])
    await lookAgain()
    await tick(2000)
    expect([0, 1].map(rowText)).toEqual([MISSES[0], ''])
    await typeWord(MISSES[2])
    expect([0, 1, 2].map(rowText)).toEqual([MISSES[0], MISSES[1], ''])
    expect(localStorage.getItem(KEY)).toBe(theirs)
  })

  it('leaves a replay of the very day the slot holds alone', async () => {
    vi.setSystemTime(new Date(2026, 9, 20, 23, 58))
    await mount()
    await typeWord(MISSES[0])
    vi.setSystemTime(new Date(2026, 9, 21, 0, 5))
    await pickArchiveDay(TODAY)
    await pickArchiveDay(YESTERDAY)
    expect(saved().date).toBe(YESTERDAY)
    await lookAgain()
    expect(rowText(0)).toBe('')
  })

  it('leaves an Archive replay alone', async () => {
    await mount()
    await pickArchiveDay(PAST)
    const theirs = otherTab([MISSES[0], ANSWER])
    await lookAgain()
    await typeWord(MISSES[1])
    expect([0, 1].map(rowText)).toEqual([MISSES[1], ''])
    expect(ended()).toBe(false)
    expect(localStorage.getItem(KEY)).toBe(theirs)
  })
})
