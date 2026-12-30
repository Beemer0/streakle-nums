// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'

// The Archive's streak card and calendar for a signed-in player: the streak
// they still have while today is unplayed (F154), and what shows when their
// results can't be read (F219).

// The player's results for the game. A test can hold the read (db.hold, a
// promise), make it answer with an error (db.fail) or reject (db.throws).
const db = vi.hoisted(() => ({ rows: [], reads: 0, hold: null, fail: null, throws: null }))
vi.mock('./supabase', () => {
  const query = () => {
    const q = {
      select: () => q,
      eq: () => q, order: () => q, range: () => q,
      then: (resolve, reject) => {
        db.reads++
        const answer = async () => {
          await db.hold
          if (db.throws) throw db.throws
          return db.fail ? { data: null, error: db.fail } : { data: db.rows, error: null }
        }
        return answer().then(resolve, reject)
      },
    }
    return q
  }
  return { supabase: { from: query } }
})

const { default: Archive } = await import('./Archive.jsx')

const PLAYER = { id: 'u-1', email: 'u-1@example.com', user_metadata: {} }
const won = (...dates) => dates.map(puzzle_date => ({ puzzle_date, completed: true }))
const lost = (puzzle_date) => ({ puzzle_date, completed: false })

const settle = () => new Promise(r => setTimeout(r, 0))
function gate() {
  let open
  const opened = new Promise(r => { open = r })
  return { opened, open: () => act(async () => { open(); await settle() }) }
}

let host, root, log
async function openArchive(user = PLAYER) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(
      <AuthContext.Provider value={{ user, signOut() {} }}>
        <Archive game="words" onSelectDate={() => {}} onClose={() => {}} />
      </AuthContext.Provider>,
    )
  })
  await act(async () => { await settle() })
}
const click = (el) => act(async () => { el.click(); await settle() })
const button = (name) => [...host.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent.trim()) === name)
const day = (label) => host.querySelector(`.ar-day[aria-label^="${label}"]`)
const streakCard = () => host.querySelector('.ar-stats')
const streakNumber = () => streakCard()?.querySelector('.ar-streak-num').textContent
const alertText = () => host.querySelector('[role="alert"]')?.textContent

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 23, 12)) // Friday, October 23, 2026
  Object.assign(db, { rows: [], reads: 0, hold: null, fail: null, throws: null })
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  log.mockRestore()
  vi.useRealTimers()
})

describe('Archive streak card (F154)', () => {
  it("shows yesterday's streak while today is unplayed, and says to play today to keep it", async () => {
    db.rows = won('2026-10-20', '2026-10-21', '2026-10-22')
    await openArchive()
    expect(streakNumber()).toBe('3')
    expect(streakCard().textContent).toContain('Play today to keep it')
  })

  it('counts today once it is won, with no reminder', async () => {
    db.rows = won('2026-10-21', '2026-10-22', '2026-10-23')
    await openArchive()
    expect(streakNumber()).toBe('3')
    expect(streakCard().textContent).not.toContain('Play today')
  })

  it('is 0, with no reminder, once today is lost', async () => {
    db.rows = [...won('2026-10-21', '2026-10-22'), lost('2026-10-23')]
    await openArchive()
    expect(streakNumber()).toBe('0')
    expect(streakCard().textContent).not.toContain('Play today')
  })

  it("shows no streak until the player's results arrive", async () => {
    const read = gate()
    db.hold = read.opened
    db.rows = won('2026-10-22', '2026-10-23')
    await openArchive()
    expect(streakCard()).toBeNull()
    expect(host.textContent).toContain('Loading…')
    await read.open()
    expect(streakNumber()).toBe('2')
  })
})

// A press on an empty part of a dialog goes to the nearest thing that can hold
// focus. If the panel can't, that is the page behind it.
describe('the open Archive, and focus', () => {
  it('can hold focus itself, and Tab still wraps inside it', async () => {
    await openArchive()
    const panel = host.querySelector('[role="dialog"]')
    const tab = (shiftKey) => act(async () => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })) })
    await act(async () => { panel.focus() })
    expect(document.activeElement).toBe(panel)
    await tab(true)
    const last = document.activeElement
    expect(last).not.toBe(panel)
    expect(panel.contains(last)).toBe(true)
    await tab(false)
    expect(document.activeElement).toBe(panel.querySelector('button'))
  })
})

describe('Archive when the results read fails (F219)', () => {
  it("says it couldn't load them, instead of a 0 streak and a calendar of unplayed days", async () => {
    db.fail = { message: 'offline' }
    await openArchive()
    expect(alertText()).toBe("Couldn't load your results")
    expect(streakCard()).toBeNull()
    expect(host.textContent).not.toMatch(/day streak/)
    expect(host.querySelectorAll('.ar-day')).toHaveLength(0)
    expect(host.querySelector('[aria-label$="not played"]')).toBeNull()
    expect(log).toHaveBeenCalledWith('Archive error:', db.fail)

    const retry = button('Retry')
    expect(retry.tagName).toBe('BUTTON')
    expect(retry.getAttribute('type')).toBe('button')
  })

  it('treats a read that throws the same way', async () => {
    db.throws = new TypeError('Failed to fetch')
    await openArchive()
    expect(alertText()).toBe("Couldn't load your results")
    expect(button('Retry')).toBeDefined()
  })

  it('retries, keeping focus on Retry while it reads, then hands focus to today on the calendar', async () => {
    db.fail = { message: 'offline' }
    await openArchive()
    const retry = button('Retry')
    retry.focus()

    const read = gate()
    Object.assign(db, { hold: read.opened, fail: null, rows: [...won('2026-10-21', '2026-10-22')] })
    await click(retry)
    expect(document.activeElement).toBe(retry)
    expect(retry.getAttribute('aria-disabled')).toBe('true')
    await click(retry) // ignored while the read runs
    expect(db.reads).toBe(2)

    await read.open()
    expect(alertText()).toBeUndefined()
    expect(day('Thursday, October 22').getAttribute('aria-label')).toBe('Thursday, October 22, completed')
    expect(streakNumber()).toBe('2')
    expect(streakCard().textContent).toContain('Play today to keep it')
    expect(document.activeElement).toBe(day('Friday, October 23'))
  })

  it('keeps focus on Retry and says so again when the retry fails too', async () => {
    db.fail = { message: 'offline' }
    await openArchive()
    const retry = button('Retry')
    retry.focus()
    const firstAlert = host.querySelector('[role="alert"]')

    const read = gate()
    db.hold = read.opened
    await click(retry)
    expect(host.querySelector('[role="alert"]')).toBe(firstAlert) // not re-announced before the retry fails
    await read.open()
    expect(db.reads).toBe(2)
    expect(document.activeElement).toBe(retry)
    expect(button('Retry').getAttribute('aria-disabled')).toBe('false')
    // A fresh alert, so screen readers announce the failure again.
    expect(host.querySelector('[role="alert"]')).not.toBe(firstAlert)
    expect(alertText()).toBe("Couldn't load your results")
  })
})
