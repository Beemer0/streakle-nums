// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from '../AuthContext'

// What the three grid games share on their one page, beyond what
// grid.a11y.test.jsx and each game's daily tests pin: the timers it cleans
// up, the board it starts for another day, and each game's own wording.
vi.mock('../saveResult', () => ({ saveResult: vi.fn() }))
vi.mock('../supabase', () => {
  const query = () => {
    const q = { select: () => q, eq: () => q, order: () => q, range: () => q, then: (res, rej) => Promise.resolve({ data: [], error: null }).then(res, rej) }
    return q
  }
  return { supabase: { auth: { getUser: async () => ({ data: { user: null }, error: null }) }, rpc: async () => ({ data: false, error: null }), from: query } }
})

// Node 25's own localStorage global can shadow happy-dom's.
const store = new Map()
vi.stubGlobal('localStorage', {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: (k) => { store.delete(k) },
  clear: () => { store.clear() },
})

const TODAY = '2026-10-21'
const PAST = '2026-10-18'
const USER = { id: 'u-1', email: 'player@example.com', user_metadata: {} }

const faceoff = await import('../faceoff/puzzle.js')
const gridiron = await import('../gridiron/puzzle.js')
const knockout = await import('../knockout/puzzle.js')
const GAMES = [
  {
    key: 'faceoff', Game: (await import('../Faceoff.jsx')).default, rules: faceoff, answers: faceoff.PLAYERS, submit: 'Submit "',
    won: '🎉 Board Complete!', lost: 'Game Over!', none: 'No player found', share: 'FACEOFF by Streakle 🏒 — October 21, 2026',
  },
  {
    key: 'gridiron', Game: (await import('../Gridiron.jsx')).default, rules: gridiron, answers: gridiron.PLAYERS, submit: 'Submit "',
    won: '🎉 Board Complete!', lost: 'Game Over!', none: 'No player found', share: 'GRIDIRON by Streakle 🏈 — October 21, 2026',
  },
  {
    key: 'knockout', Game: (await import('../Knockout.jsx')).default, rules: knockout, answers: knockout.FIGHTERS, submit: 'Confirm:',
    won: '🥊 Flawless Victory!', lost: 'Game Over', none: 'No fighter found', share: 'KNOCKOUT by Streakle 🥊 — October 21, 2026',
  },
]

let host, root
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 21, 12))
  store.clear()
})
afterEach(() => {
  if (root) leave()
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
function leave() {
  act(() => root.unmount())
  host.remove()
  root = null
}

const tick = (ms) => act(async () => { vi.advanceTimersByTime(ms) })
const click = (el) => act(async () => { el.click() })
const button = (label) => [...host.querySelectorAll('button')].find(el => el.textContent.trim().startsWith(label))
const cellEl = (key) => host.querySelector(`[data-cell="${key}"]`)
const input = () => host.querySelector('input[placeholder^="Search"]')
const falling = () => [...host.querySelectorAll('div')].filter(el => el.style.animation.startsWith('confetti'))
const shaking = () => [...host.querySelectorAll('[data-cell]')].filter(el => el.style.animation.startsWith('shake'))
const spoken = () => [...host.querySelectorAll('.sr-only[aria-live]')].map(el => el.textContent).join('')

async function type(text) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input(), text)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function pickArchiveDay(date) {
  await click(host.querySelector('button[aria-label="Archive"]'))
  await tick(0)
  await click(host.querySelector(`button[title="${date}"]`))
  await tick(200)
}

for (const g of GAMES) {
  const { rows, cols } = g.rules.getDailyPuzzle(TODAY)
  const fits = g.rules.fitsOn(TODAY)
  const KEYS = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => `${r}-${c}`))
  const fitsCell = (p, key) => fits(p, rows[key[0]]) && fits(p, cols[key[2]])
  const missFor = (key) => g.answers.find(p => !fitsCell(p, key)).n

  // Nine different answers, one per cell.
  function solution() {
    const picked = {}
    const fill = ([key, ...rest]) => {
      if (!key) return true
      for (const p of g.answers) {
        if (!fitsCell(p, key) || Object.values(picked).includes(p.n)) continue
        picked[key] = p.n
        if (fill(rest)) return true
        delete picked[key]
      }
      return false
    }
    if (!fill(KEYS)) throw new Error(`no solution for ${g.key}`)
    return picked
  }

  async function guess(key, name) {
    await click(cellEl(key))
    await type(name)
    await click([...host.querySelectorAll('[role="group"] > [role="button"]')].find(el => el.firstChild.textContent === name))
    await click(button(g.submit))
  }
  async function win() {
    for (const [key, name] of Object.entries(solution())) await guess(key, name)
  }

  describe(g.key, () => {
    it('leaves no timer running when the page goes: a search just opened, a miss, a win', async () => {
      const moves = {
        open: () => click(cellEl('0-0')),
        miss: () => guess('1-1', missFor('1-1')),
        win,
      }
      for (const [name, move] of Object.entries(moves)) {
        store.clear()
        await mount(g.Game)
        await tick(5000) // any start-up timer has run
        await move()
        expect(vi.getTimerCount(), name).toBeGreaterThan(0)
        leave()
        expect(vi.getTimerCount(), name).toBe(0)
      }
    })

    it('takes the confetti down once it has fallen', async () => {
      await mount(g.Game)
      await win()
      expect(falling()).toHaveLength(30)
      await tick(1600)
      expect(falling()).toHaveLength(0)
      expect(host.querySelector('.rc-title').textContent).toBe(g.won)
    })

    it('starts another day from scratch, with nothing of the last board left behind', async () => {
      await mount(g.Game)
      await win()
      const board = cellEl('0-0')
      // The Archive's own 150 ms sees the day change while the confetti falls.
      await pickArchiveDay(PAST)
      expect(cellEl('0-0')).not.toBe(board)
      expect(falling()).toHaveLength(0)
      expect(spoken()).toBe('')
      expect(host.textContent).toContain('9 guesses left')

      await guess('1-1', g.answers.find(p => !g.rules.fitsOn(PAST)(p, g.rules.getDailyPuzzle(PAST).rows[1])).n)
      expect(shaking()).toHaveLength(1)
      expect(input()).not.toBeNull()
      await pickArchiveDay('2026-10-17')
      expect(shaking()).toHaveLength(0)
      expect(input()).toBeNull()
      expect(spoken()).toBe('')
    })

    it('keeps the board, search and all, when its own day is picked again', async () => {
      await mount(g.Game)
      await guess('0-0', missFor('0-0'))
      await type('an')
      const board = cellEl('0-0')
      await pickArchiveDay(TODAY)
      expect(cellEl('0-0')).toBe(board)
      expect(input().value).toBe('an')
      expect(host.textContent).toContain('8 guesses left')
    })

    it('says nothing about a search of spaces alone', async () => {
      await mount(g.Game)
      await click(cellEl('0-0'))
      await type('  ')
      await tick(1000)
      expect(host.textContent).not.toContain(g.none)
      await type('zzqxj')
      expect(host.textContent).toContain(g.none)
    })

    it('keeps its own ending and share text', async () => {
      const share = vi.fn(async () => {})
      vi.stubGlobal('navigator', { ...navigator, share })
      try {
        await mount(g.Game)
        await guess('0-0', solution()['0-0'])
        for (let i = 0; i < 8; i++) await guess('2-2', missFor('2-2'))
        expect(host.querySelector('.rc-title').textContent).toBe(g.lost)
        await click(host.querySelector('.rc-share button'))
        const score = /Score: (\d+)/.exec(host.textContent)[1]
        expect(share).toHaveBeenCalledWith({
          text: `${g.share}\nScore: ${score} | 1/9 cells\n✅⬜⬜\n⬜⬜⬜\n⬜⬜⬜\n\nPlay at: playstreakle.com/${g.key}`,
        })
      } finally {
        vi.stubGlobal('navigator', window.navigator)
      }
    })
  })
}

// Each route is its own chunk: an answer bank reached from the shared page,
// or from another game's, would load on every grid game.
describe("a grid page's answers", () => {
  // (Variable paths: Vite rewrites a literal new URL('./x', import.meta.url).)
  const HERE = './'
  const importsOf = (file) => [...readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(/from ['"]([^'"]+)['"]/g)].map(m => m[1])
  const BANK = /(faceoff|gridiron|knockout)\//

  it('are imported by no shared module', () => {
    const shared = readdirSync(new URL(HERE, import.meta.url)).filter(f => /\.jsx?$/.test(f) && !f.includes('.test.'))
    expect(shared).toContain('GridGame.jsx')
    expect(shared.flatMap(importsOf).filter(path => BANK.test(path))).toEqual([])
  })

  it.each([['Faceoff', 'faceoff'], ['Gridiron', 'gridiron'], ['Knockout', 'knockout']])('are only its own on %s', (page, bank) => {
    const banks = importsOf(`../${page}.jsx`).filter(path => BANK.test(path)).map(path => BANK.exec(path)[1])
    expect([...new Set(banks)]).toEqual([bank])
  })
})
