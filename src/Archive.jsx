import { useState, useEffect, useRef } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from './supabase'
import { fetchAllRows } from './pagedFetch'
import { useDialogFocus } from './useDialogFocus'
import { streakStatus } from './streak'
import { GAME_BY_KEY } from './games'
import GameIcon from './GameIcon'
import './Archive.css'

// ─── Config ───────────────────────────────────────────────────────────────────
const LAUNCH_DATE = '2026-05-16'
const FREE_DAYS   = 7

// Games that shipped after LAUNCH_DATE start their calendar later.
const GAME_META = {
  mines:    { start: '2026-09-04' },
  weave:    { start: '2026-10-17' },
  scramble: { start: '2026-10-18' },
}

const LEGEND = [
  { className: 'is-won',  label: 'Completed' },
  { className: 'is-lost', label: 'Attempted' },
  { className: '',        label: 'Not played' },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────
function toLocalStr(date) {
  return date.toLocaleDateString('en-CA') // YYYY-MM-DD
}

function getTodayStr() {
  return toLocalStr(new Date())
}

function isAvailable(dateStr, launchStr = LAUNCH_DATE) {
  const launch = new Date(launchStr + 'T00:00:00')
  const date   = new Date(dateStr    + 'T00:00:00')
  const today  = new Date(); today.setHours(23, 59, 59, 999)
  return date >= launch && date <= today
}

function isLocked(dateStr, user) {
  if (user) return false
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - FREE_DAYS + 1)
  cutoff.setHours(0, 0, 0, 0)
  return new Date(dateStr + 'T00:00:00') < cutoff
}

// What a screen reader hears for a day button: the date the grid's column
// and the calendar's month heading show sighted players, then the day's state.
function dayLabel(dateStr, { win, loss, open, locked }) {
  const date = new Date(dateStr + 'T00:00:00')
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const status = win ? 'completed'
    : loss ? 'attempted'
    : open ? 'not played'
    : locked ? 'sign in to unlock'
    : null
  return status ? `${date}, ${status}` : date
}

function getCalendarDays(year, month) {
  const firstDow    = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells       = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(toLocalStr(new Date(year, month, d)))
  return cells
}

// ─── Icons (16px grid, currentColor, like GameShell's) ────────────────────────
function Glyph({ size = 16, strokeWidth = 1.8, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}
const CloseIcon = () => <Glyph size={14}><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></Glyph>
const PrevIcon  = () => <Glyph><path d="M10 3.5L5.5 8l4.5 4.5" /></Glyph>
const NextIcon  = () => <Glyph><path d="M6 3.5L10.5 8 6 12.5" /></Glyph>
const CheckIcon = () => <Glyph size={10} strokeWidth={2.4}><path d="M3 8.5l3.2 3.2L13 4.5" /></Glyph>
const LockIcon  = ({ size = 13 }) => (
  <Glyph size={size} strokeWidth={1.6}>
    <rect x="3" y="7" width="10" height="7" rx="1.6" />
    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
  </Glyph>
)

// ─── Component ────────────────────────────────────────────────────────────────
export default function Archive({ game, onSelectDate, onClose }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  // The last read of this player's results for this game: { results } (date →
  // completed), or { failed } (which read failed, counting from 1) with
  // `retrying` while Retry's read runs. Only shown for the player and game it
  // was read for.
  const [read,     setRead]     = useState(null)
  const [attempt,  setAttempt]  = useState(0)
  const [selected, setSelected] = useState(null)

  const info      = GAME_BY_KEY[game]
  const launchStr = GAME_META[game]?.start ?? LAUNCH_DATE
  const today  = new Date()
  const launch = new Date(launchStr + 'T00:00:00')

  const [viewYear,  setViewYear]  = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())

  const todayStr = getTodayStr()
  const panelRef = useRef(null)

  // ── Fetch results ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!userId) return
    let live = true
    fetchAllRows(() => supabase
      .from('game_results')
      .select('puzzle_date, completed')
      .eq('user_id', userId)
      .eq('game', game), ['puzzle_date'])
      .then(({ data, error }) => {
        if (error) throw error
        const map = {}
        data.forEach(r => { map[r.puzzle_date] = r.completed })
        if (live) setRead({ userId, game, results: map })
      })
      .catch(error => {
        console.error('Archive error:', error)
        if (live) setRead({ userId, game, failed: attempt + 1, retrying: false })
      })
    return () => { live = false }
  }, [game, userId, attempt])

  const current = userId && read?.userId === userId && read.game === game ? read : null
  const loading = !!userId && !current
  const failed  = !!current?.failed
  const results = current?.results ?? {}

  // Retry keeps its button (and focus) while the read runs: the error stays up
  // until the calendar can replace it.
  function retry() {
    if (current?.retrying) return
    setRead({ ...current, retrying: true })
    setAttempt(a => a + 1)
  }

  // ── Escape to close ──────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // ── Focus: move into the dialog on open, trap Tab, restore on close ───────
  useDialogFocus(panelRef)

  // An arrow disables itself on reaching the first or the current month, and
  // a disabled button drops focus out of the dialog: hand it to the other one.
  const monthBarRef = useRef(null)
  useEffect(() => {
    const active = document.activeElement
    if (panelRef.current?.contains(active) && !active.disabled) return
    monthBarRef.current?.querySelector('button:not(:disabled)')?.focus()
  }, [viewYear, viewMonth])

  // A Retry that worked takes its button (and focus) away with the error:
  // hand focus to today on the calendar that replaced it, or a month arrow.
  useEffect(() => {
    if (panelRef.current?.contains(document.activeElement)) return
    const today = panelRef.current?.querySelector('.ar-day[aria-current="date"]:not(:disabled)')
    ;(today ?? monthBarRef.current?.querySelector('button:not(:disabled)'))?.focus()
  }, [failed])

  // ── Month navigation ─────────────────────────────────────────────────────
  const canGoBack    = !(viewYear === launch.getFullYear() && viewMonth === launch.getMonth())
  const canGoForward = !(viewYear === today.getFullYear()  && viewMonth === today.getMonth())

  function prevMonth() {
    if (!canGoBack) return
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }
  function nextMonth() {
    if (!canGoForward) return
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  // ── Stats for current view month ─────────────────────────────────────────
  const calDays   = getCalendarDays(viewYear, viewMonth)
  const available = calDays.filter(Boolean).filter(d => isAvailable(d, launchStr))
  const completed = available.filter(d => results[d] === true)
  const { streak, atRisk } = streakStatus(
    Object.entries(results).map(([puzzle_date, done]) => ({ puzzle_date, completed: done })), todayStr)

  // ── Select handler ───────────────────────────────────────────────────────
  function handleSelect(dateStr) {
    if (!dateStr || !isAvailable(dateStr, launchStr) || isLocked(dateStr, user)) return
    setSelected(dateStr)
    setTimeout(() => { onSelectDate(dateStr); onClose() }, 150)
  }

  const monthName = new Date(viewYear, viewMonth, 1)
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const progress = available.length ? Math.round((completed.length / available.length) * 100) : 0

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="ar-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={panelRef} className="ar-panel" role="dialog" aria-modal="true" aria-label="Puzzle archive"
        style={{ '--ar-game': info.color }}>

        {/* ── Header ── */}
        <div className="ar-head">
          <GameIcon game={info} size={32} />
          <div className="ar-head-text">
            <h2 className="ar-title">{info.title} Archive</h2>
            <div className="ar-sub">
              {user ? 'All puzzles since launch' : 'Last 7 days · sign in for full history'}
            </div>
          </div>
          <button type="button" className="ar-btn" aria-label="Close archive" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        {/* ── Streak + Stats (logged in, once their results are in) ── */}
        {current?.results && (
          <div className="ar-stats">
            <div className="ar-stats-row">
              <div className="ar-streak">
                <span className={atRisk ? 'ar-fire is-at-risk' : 'ar-fire'} aria-hidden="true">🔥</span>
                <span className="ar-streak-num">{streak}</span>
                <span>day streak</span>
              </div>
              <div className="ar-count"><b>{completed.length}</b> / {available.length} this month</div>
            </div>
            {atRisk && (
              <div className="ar-risk"><span aria-hidden="true">⏳</span> Play today to keep it</div>
            )}
            <div className="ar-bar">
              <div className="ar-bar-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {/* ── Sign-in nudge (guest) ── */}
        {!user && (
          <div className="ar-nudge">
            <LockIcon />
            <span>You're only seeing the last 7 days. Sign in to play every puzzle since launch.</span>
          </div>
        )}

        {/* ── Calendar ── */}
        <div className="ar-cal">
          <div className="ar-monthbar" ref={monthBarRef}>
            <button type="button" className="ar-btn" aria-label="Previous month" onClick={prevMonth} disabled={!canGoBack}>
              <PrevIcon />
            </button>
            {/* Polite live region: the arrows keep focus, so the new month is read out. */}
            <span className="ar-month" aria-live="polite">{monthName}</span>
            <button type="button" className="ar-btn" aria-label="Next month" onClick={nextMonth} disabled={!canGoForward}>
              <NextIcon />
            </button>
          </div>

          {/* Each day's label names its weekday, so screen readers skip this row. */}
          <div className="ar-dow" aria-hidden="true">
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <div key={d}>{d}</div>)}
          </div>

          {loading ? (
            <div className="ar-loading">Loading…</div>
          ) : failed ? (
            <div className="ar-error">
              {/* Keyed by the read that failed: a failed retry gets a fresh
                  alert, so it is announced too. */}
              <p key={current.failed} role="alert">Couldn't load your results</p>
              <button type="button" className="ar-retry" onClick={retry} aria-disabled={current.retrying}>
                {current.retrying ? 'Retrying…' : 'Retry'}
              </button>
            </div>
          ) : (
            <div className="ar-days">
              {calDays.map((dateStr, i) => {
                if (!dateStr) return <div key={`e${i}`} />

                const avail   = isAvailable(dateStr, launchStr)
                const locked  = isLocked(dateStr, user)
                const open    = avail && !locked
                const played  = dateStr in results
                const win     = open && results[dateStr] === true
                const loss    = open && played && !win
                const dayNum  = parseInt(dateStr.split('-')[2], 10)
                const classes = [
                  'ar-day',
                  !avail && 'is-off',
                  avail && locked && 'is-locked',
                  dateStr === todayStr && 'is-today',
                  win && 'is-won',
                  loss && 'is-lost',
                  dateStr === selected && 'is-selected',
                ].filter(Boolean).join(' ')

                return (
                  <button
                    key={dateStr}
                    type="button"
                    className={classes}
                    onClick={() => handleSelect(dateStr)}
                    disabled={!open}
                    aria-label={dayLabel(dateStr, { win, loss, open, locked: avail && locked })}
                    aria-current={dateStr === todayStr ? 'date' : undefined}
                    title={locked ? 'Sign in to unlock' : dateStr}
                    style={{ animationDelay: `${(i % 7) * 0.025}s` }}
                  >
                    <span className="ar-num">{dayNum}</span>
                    <span className="ar-mark">
                      {win && <CheckIcon />}
                      {loss && <span className="ar-dot" />}
                      {avail && locked && <LockIcon size={9} />}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* ── Legend ── */}
        <div className="ar-legend">
          {LEGEND.map(({ className, label }) => (
            <span key={label} className="ar-key">
              <span className={`ar-swatch ${className}`.trim()} />
              {label}
            </span>
          ))}
        </div>

      </div>
    </div>
  )
}
