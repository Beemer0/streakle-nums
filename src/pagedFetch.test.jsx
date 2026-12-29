// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { GAMES } from './games'

// PostgREST answers at most 1,000 rows a request, silently. A player who plays
// all nine games passes that after 112 days, so every read of a player's
// results must page through them, or today's results and streaks vanish.

// game_results behind that cap: a request with no .order() gets the rows in
// whatever order the table holds them, and never more than 1,000.
const CAP = 1000
const db = vi.hoisted(() => ({ rows: [], requests: [], failFrom: null }))
vi.mock('./supabase', () => {
  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
  const from = () => {
    const where = [], order = []
    let columns = [], range = [0, Infinity]
    const q = {
      select: (list) => { columns = list.split(',').map(c => c.trim()); return q },
      eq: (col, value) => { where.push([col, value]); return q },
      order: (col) => { order.push(col); return q },
      range: (lo, hi) => { range = [lo, hi]; return q },
      then: (resolve, reject) => {
        db.requests.push({ order: [...order], range })
        const failed = db.failFrom != null && range[0] >= db.failFrom
        const rows = db.rows
          .filter(r => where.every(([col, value]) => r[col] === value))
          .sort((a, b) => order.reduce((d, col) => d || compare(a[col], b[col]), 0))
          .slice(range[0], Math.min(range[1] + 1, range[0] + CAP))
          .map(r => Object.fromEntries(columns.map(c => [c, r[c]])))
        return Promise.resolve(failed ? { data: null, error: new Error('timed out') } : { data: rows, error: null })
          .then(resolve, reject)
      },
    }
    return q
  }
  return { supabase: { from, rpc: async () => ({ data: false, error: null }) } }
})

const { fetchAllRows, PAGE_SIZE } = await import('./pagedFetch')
const { supabase } = await import('./supabase')
const { default: Home } = await import('./Home.jsx')
const { default: Archive } = await import('./Archive.jsx')
const { useStreak } = await import('./useStreak')

const ANA = { id: 'u-ana', email: 'ana@example.com', user_metadata: {} }
const TODAY = '2026-12-28'
const daysBack = (n) => {
  const d = new Date(`${TODAY}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}
// Every game won on each of the `days` days ending today, oldest first: the
// order they were saved in, so the rows an unpaged read drops are the newest.
const played = (days, games) => Array.from({ length: days }, (_, n) =>
  games.map(game => ({ user_id: ANA.id, game, puzzle_date: daysBack(days - 1 - n), completed: true }))).flat()
const all = () => supabase.from('game_results').select('game, puzzle_date').eq('user_id', ANA.id)

let host, root, log
async function render(node) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<AuthContext.Provider value={{ user: ANA, signOut() {} }}>{node}</AuthContext.Provider>)
  })
  await act(async () => { await new Promise(r => setTimeout(r, 20)) })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 28, 12))
  Object.assign(db, { rows: [], requests: [], failFrom: null })
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(async () => {
  if (root) await act(async () => root.unmount())
  host?.remove()
  root = host = null
  log.mockRestore()
  vi.useRealTimers()
})

describe('fetchAllRows', () => {
  it('reads past the 1,000-row cap, a page at a time, in the order given', async () => {
    db.rows = played(250, GAMES.map(g => g.key)) // 2,250 rows
    const { data, error } = await fetchAllRows(all, ['puzzle_date', 'game'])
    expect(error).toBe(null)
    expect(data).toHaveLength(2250)
    expect(new Set(data.map(r => `${r.game} ${r.puzzle_date}`)).size).toBe(2250)
    expect(data[0].puzzle_date).toBe(daysBack(249))
    expect(data.at(-1).puzzle_date).toBe(TODAY)
    expect(db.requests).toEqual([[0, 999], [1000, 1999], [2000, 2999]].map(range => ({ order: ['puzzle_date', 'game'], range })))
  })

  it('asks once for a short answer, and once more when a page comes back exactly full', async () => {
    db.rows = played(3, ['words'])
    expect((await fetchAllRows(all, ['puzzle_date'])).data).toHaveLength(3)
    expect(db.requests).toHaveLength(1)
    db.requests = []
    db.rows = played(PAGE_SIZE, ['words'])
    expect((await fetchAllRows(all, ['puzzle_date'])).data).toHaveLength(PAGE_SIZE)
    expect(db.requests).toHaveLength(2)
  })

  it('answers with the error, never part of the rows, when a later page fails', async () => {
    db.rows = played(1500, ['words'])
    db.failFrom = 1000
    const { data, error } = await fetchAllRows(all, ['puzzle_date'])
    expect(data).toBe(null)
    expect(error.message).toBe('timed out')
  })

  it('refuses to page without an order', async () => {
    await expect(fetchAllRows(all, [])).rejects.toThrow('columns to order by')
    await expect(fetchAllRows(all)).rejects.toThrow('columns to order by')
  })
})

describe('a player with more than 1,000 results', () => {
  it('Home still shows today\'s results and every streak', async () => {
    db.rows = played(227, GAMES.map(g => g.key)) // launch day to today, 2,043 rows
    await render(<Home />)
    const rows = [...host.querySelectorAll('.game-row')]
    expect(rows).toHaveLength(GAMES.length)
    for (const row of rows) {
      expect(row.textContent).toContain('227')
      expect(row.textContent).toContain('Done')
    }
  })

  it('a game page keeps the whole streak', async () => {
    db.rows = played(1200, ['words'])
    let seen
    const Probe = () => { seen = useStreak('words'); return null }
    await render(<Probe />)
    expect(seen).toMatchObject({ streak: 1200, atRisk: false, loading: false, error: null })
  })

  it('the Archive counts every day', async () => {
    db.rows = played(1200, ['words'])
    await render(<Archive game="words" onSelectDate={() => {}} onClose={() => {}} />)
    expect(host.querySelector('.ar-streak-num').textContent).toBe('1200')
  })

  it('Home shows no streaks, rather than wrong ones, when a page fails', async () => {
    db.rows = played(227, GAMES.map(g => g.key))
    db.failFrom = 1000
    await render(<Home />)
    expect([...host.querySelectorAll('.game-status')].map(el => el.textContent.trim()).join('')).toBe('')
    expect(log).toHaveBeenCalledWith('Error loading results:', expect.any(Error))
  })
})
