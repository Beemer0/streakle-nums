// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'

// A game page's streak line: whose streak it shows, when it reads it, and that
// it catches up the moment a result reaches the database (F154, F280, F181).

// A tiny game_results table behind the Supabase client. A test can hold a
// player's reads (db.hold) to answer them late, fail every read (db.fail) or
// every write (db.failWrite).
const db = vi.hoisted(() => ({ rows: [], reads: 0, hold: null, fail: null, failWrite: null, session: null }))
const getUser = vi.hoisted(() => vi.fn(async () => ({ data: { user: null }, error: null })))
vi.mock('./supabase', () => {
  const matches = (row, where) => Object.entries(where).every(([col, value]) => row[col] === value)
  const from = () => {
    let columns = []
    const where = {}
    const q = {
      select: (list) => { columns = list.split(',').map(c => c.trim()); return q },
      eq: (col, value) => { where[col] = value; return q },
      order: () => q,
      range: () => q,
      then: (resolve, reject) => {
        db.reads++
        const answer = async () => {
          await db.hold?.(where)
          if (db.fail) return { data: null, error: db.fail }
          const rows = db.rows.filter(r => matches(r, where)).map(r => Object.fromEntries(columns.map(c => [c, r[c]])))
          return { data: rows, error: null }
        }
        return answer().then(resolve, reject)
      },
      upsert: async (row) => {
        if (db.failWrite) return { error: db.failWrite }
        const key = { user_id: row.user_id, game: row.game, puzzle_date: row.puzzle_date }
        if (!db.rows.some(r => matches(r, key))) db.rows.push({ ...row })
        return { error: null }
      },
    }
    return q
  }
  return { supabase: { from, auth: { getUser, getSession: async () => ({ data: { session: db.session } }) } } }
})

// Node 25's own (method-less, without --localstorage-file) localStorage
// shadows happy-dom's; saveResult's outbox needs a working one.
function memoryStorage() {
  const data = new Map()
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)) },
    removeItem: (k) => { data.delete(k) },
    clear: () => { data.clear() },
  }
}
vi.stubGlobal('localStorage', memoryStorage())

const { useStreak } = await import('./useStreak')
const { saveResult } = await import('./saveResult')
const { RESULT_SAVED } = await import('./streak')

const TODAY = '2026-10-23'
const ANA = { id: 'u-ana', email: 'ana@example.com', user_metadata: {} }
const BO = { id: 'u-bo', email: 'bo@example.com', user_metadata: {} }
const result = (user, game, puzzle_date, completed = true) => ({ user_id: user.id, game, puzzle_date, completed })
const NONE = { streak: 0, atRisk: false }

// A gate a test opens to let a held read answer.
function gate() {
  let open
  const opened = new Promise(r => { open = r })
  return { opened, open: () => act(async () => { open(); await settle() }) }
}
const settle = () => new Promise(r => setTimeout(r, 0))

let seen, host, root, log
function Probe({ game }) {
  seen = useStreak(game)
  return null
}
async function show({ user = null, loading = false, game = 'words' } = {}) {
  await act(async () => {
    root.render(<AuthContext.Provider value={{ user, loading, signOut() {} }}><Probe game={game} /></AuthContext.Provider>)
  })
}
const settled = () => act(async () => { await settle() })
const streakOf = () => ({ streak: seen.streak, atRisk: seen.atRisk })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 23, 12))
  Object.assign(db, { rows: [], reads: 0, hold: null, fail: null, failWrite: null, session: null })
  getUser.mockClear()
  localStorage.clear()
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  log.mockRestore()
  vi.useRealTimers()
})

describe('useStreak', () => {
  it('is 0 for a guest, and reads nothing', async () => {
    await show()
    await settled()
    expect(seen).toEqual({ ...NONE, loading: false, error: null })
    expect(db.reads).toBe(0)
  })

  it('waits while the session is read, then shows that player\'s streak, without asking for the user again', async () => {
    db.rows = [result(ANA, 'words', '2026-10-21'), result(ANA, 'words', '2026-10-22')]
    await show({ loading: true })
    await settled()
    expect(seen).toEqual({ ...NONE, loading: true, error: null })
    expect(db.reads).toBe(0)

    await show({ user: ANA })
    await settled()
    // Today unplayed: yesterday's run, at risk.
    expect(seen).toEqual({ streak: 2, atRisk: true, loading: false, error: null })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('counts today once it is won, and nothing once it is lost', async () => {
    db.rows = [
      result(ANA, 'words', '2026-10-21'), result(ANA, 'words', '2026-10-22'), result(ANA, 'words', TODAY),
      result(ANA, 'link', '2026-10-21'), result(ANA, 'link', '2026-10-22'), result(ANA, 'link', TODAY, false),
      result(BO, 'words', '2026-10-20'),
    ]
    await show({ user: ANA })
    await settled()
    expect(streakOf()).toEqual({ streak: 3, atRisk: false })
    await show({ user: ANA, game: 'link' })
    await settled()
    expect(streakOf()).toEqual(NONE)
  })

  it('drops the streak the moment the player signs out', async () => {
    db.rows = [result(ANA, 'words', '2026-10-22'), result(ANA, 'words', TODAY)]
    await show({ user: ANA })
    await settled()
    expect(seen.streak).toBe(2)

    const reads = db.reads
    await show({ user: null })
    expect(seen).toEqual({ ...NONE, loading: false, error: null })
    await settled()
    expect(seen.streak).toBe(0)
    expect(db.reads).toBe(reads)
  })

  it("shows the next player's streak once it is read, never the last one's", async () => {
    db.rows = [result(ANA, 'words', '2026-10-21'), result(ANA, 'words', '2026-10-22'), result(BO, 'words', TODAY)]
    await show({ user: ANA })
    await settled()
    expect(streakOf()).toEqual({ streak: 2, atRisk: true })

    const bo = gate()
    db.hold = (where) => where.user_id === BO.id && bo.opened
    await show({ user: BO })
    await settled()
    expect(seen).toEqual({ ...NONE, loading: true, error: null })
    await bo.open()
    expect(seen).toEqual({ streak: 1, atRisk: false, loading: false, error: null })
  })

  it('ignores a late answer for a player or a game it no longer shows', async () => {
    db.rows = [
      result(ANA, 'words', '2026-10-21'), result(ANA, 'words', '2026-10-22'),
      result(BO, 'words', TODAY), result(BO, 'link', '2026-10-22'),
    ]
    const ana = gate()
    db.hold = (where) => where.user_id === ANA.id && ana.opened
    await show({ user: ANA })
    await show({ user: BO })
    await settled()
    expect(streakOf()).toEqual({ streak: 1, atRisk: false })
    await ana.open() // Ana's reads answer after Bo's
    expect(streakOf()).toEqual({ streak: 1, atRisk: false })

    const words = gate()
    db.hold = (where) => where.game === 'words' && words.opened
    await show({ user: BO, game: 'words' })
    await show({ user: BO, game: 'link' })
    await settled()
    expect(streakOf()).toEqual({ streak: 1, atRisk: true })
    await words.open()
    expect(streakOf()).toEqual({ streak: 1, atRisk: true })
  })

  it('goes up right after a win is saved, without a reload', async () => {
    db.rows = [result(ANA, 'words', '2026-10-21'), result(ANA, 'words', '2026-10-22')]
    db.session = { user: ANA }
    await show({ user: ANA })
    await settled()
    expect(streakOf()).toEqual({ streak: 2, atRisk: true })

    await act(() => saveResult({ game: 'words', puzzleDate: TODAY, completed: true, score: 4 }))
    await settled()
    expect(streakOf()).toEqual({ streak: 3, atRisk: false })
  })

  it('ends right after a loss is saved', async () => {
    db.rows = [result(ANA, 'mines', '2026-10-22')]
    db.session = { user: ANA }
    await show({ user: ANA, game: 'mines' })
    await settled()
    expect(streakOf()).toEqual({ streak: 1, atRisk: true })

    await act(() => saveResult({ game: 'mines', puzzleDate: TODAY, completed: false, score: 200, swaps_used: 3 }))
    await settled()
    expect(streakOf()).toEqual(NONE)
  })

  it("doesn't count a result still waiting to be written, or another game's or player's", async () => {
    db.rows = [result(ANA, 'words', '2026-10-22')]
    db.session = { user: ANA }
    await show({ user: ANA })
    await settled()
    const reads = db.reads

    db.failWrite = { message: 'network down' }
    await act(() => saveResult({ game: 'words', puzzleDate: TODAY, completed: true }))
    db.failWrite = null
    await act(() => saveResult({ game: 'link', puzzleDate: TODAY, completed: true }))
    await act(async () => {
      window.dispatchEvent(new CustomEvent(RESULT_SAVED, { detail: { userId: BO.id, game: 'words', puzzleDate: TODAY, completed: true } }))
    })
    await settled()
    expect(db.reads).toBe(reads)
    expect(streakOf()).toEqual({ streak: 1, atRisk: true })
  })

  it('reports a failed read, and keeps the streak it had when a refresh fails', async () => {
    db.fail = { message: 'offline' }
    await show({ user: ANA })
    await settled()
    expect(seen).toEqual({ ...NONE, loading: false, error: db.fail })
    expect(log).toHaveBeenCalledWith('Error loading streak:', db.fail)

    await show({ user: null })
    db.fail = null
    db.rows = [result(ANA, 'words', '2026-10-22')]
    await show({ user: ANA })
    await settled()
    expect(seen).toEqual({ streak: 1, atRisk: true, loading: false, error: null })

    db.fail = { message: 'offline again' }
    await act(async () => {
      window.dispatchEvent(new CustomEvent(RESULT_SAVED, { detail: { userId: ANA.id, game: 'words', puzzleDate: TODAY, completed: true } }))
    })
    await settled()
    expect(seen).toEqual({ streak: 1, atRisk: true, loading: false, error: db.fail })
  })
})
