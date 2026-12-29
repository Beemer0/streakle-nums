import { useState, useEffect } from 'react'
import { useAuth } from './AuthContext'
import { getSupabase } from './supabaseLoader'
import { fetchAllRows } from './pagedFetch'
import UserMenu from './UserMenu'
import { streakStatus, RESULT_SAVED } from './streak'
import { useSeo, PAGE_SEO } from './seo'
import { GAMES, GROUPS } from './games'
import GameIcon from './GameIcon'
import { AdAsk } from './AdChoice'

// Each game's { streak, atRisk } on `today`, from the player's results.
function streaksByGame(results, today) {
  const byGame = {}
  results.forEach(r => {
    if (!byGame[r.game]) byGame[r.game] = []
    byGame[r.game].push(r)
  })
  return Object.fromEntries(Object.entries(byGame).map(([game, rows]) => [game, streakStatus(rows, today)]))
}

export default function Home() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [todayResults, setTodayResults] = useState({})
  const [streaks, setStreaks] = useState({})
  // Whose results todayResults/streaks hold: they only show for that player,
  // never before they arrive, after a failed read or once signed out.
  const [resultsFor, setResultsFor] = useState(null)

  useSeo(PAGE_SEO.home)

  const hasResults = !!userId && resultsFor === userId
  const doneToday = GAMES.filter(g => todayResults[g.key] === true).length

  // Read once per player (a refreshed session is a new user object, not a new
  // player), and again whenever a result of theirs reaches the database: after
  // sign-in, AuthProvider sends what they won as a guest, and that write can
  // land after this read. Only the newest read's answer is shown.
  useEffect(() => {
    if (!userId) return
    let live = true
    let latest = 0
    const load = async () => {
      const ticket = ++latest
      const today = new Date().toLocaleDateString('en-CA')
      try {
        const supabase = await getSupabase()
        const { data, error } = await fetchAllRows(() => supabase
          .from('game_results')
          .select('game, puzzle_date, completed')
          .eq('user_id', userId), ['puzzle_date', 'game'])
        if (error) throw error
        if (!live || ticket !== latest) return
        const map = {}
        data.forEach(r => { if (r.puzzle_date === today) map[r.game] = r.completed })
        setTodayResults(map)
        setStreaks(streaksByGame(data, today))
        setResultsFor(userId)
      } catch (error) {
        console.error('Error loading results:', error)
      }
    }
    const onSaved = ({ detail }) => { if (detail?.userId === userId) load() }
    load()
    window.addEventListener(RESULT_SAVED, onSaved)
    return () => {
      live = false
      window.removeEventListener(RESULT_SAVED, onSaved)
    }
  }, [userId])

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '48px 24px 48px',
      position: 'relative',
    }}>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:translateY(0) } }
        /* The logo only rises: the h1 is the page's largest paint, and a fade
           from opacity 0 holds that paint (LCP) back until the fade ends. */
        @keyframes riseIn { from { transform:translateY(10px) } to { transform:translateY(0) } }
        @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:0.4} }
        .game-row { text-decoration: none; display: flex; align-items: center; transition: background 0.15s; }
        .home-group { font-size: 11px; font-weight: 700; letter-spacing: 2.5px; text-transform: uppercase; color: var(--muted); margin: 0 0 10px 4px; }
        .game-row:hover { background: var(--surface-raised) !important; }
        .game-row:hover .game-row-cta { background: var(--gold-hover) !important; }
        /* Keyboard focus: each group's card clips its rows (overflow hidden, 12px
           corners) and a later row paints over an earlier one, so the global
           outset ring would vanish on a group's first row and show on the wrong
           row elsewhere. Drawn 4–6px inside the row instead, the ring clears the
           4px game stripe and the corner curve. */
        .game-row:focus-visible { outline-offset: -6px; }
        @media (max-width: 520px) {
          /* Phones: name and Play on one line; the description and any ✓ Done / 🔥 streak under them. */
          .game-row {
            display: grid !important; padding: 9px 16px !important; gap: 3px 12px !important;
            grid-template-columns: 28px minmax(0, 1fr) auto;
            grid-template-areas: 'icon name cta' 'icon desc status';
            align-items: center;
          }
          .game-icon { grid-area: icon; align-self: start; }
          .game-icon-tile { width: 28px !important; height: 28px !important; border-radius: 8px !important; }
          .game-icon-tile svg { width: 16px; height: 16px; }
          .game-name { grid-area: name; width: auto !important; }
          .game-desc { grid-area: desc; font-size: 12px !important; line-height: 1.45 !important; }
          .game-status { grid-area: status; align-self: start; min-width: 0 !important; }
          .game-cta { grid-area: cta; }
          .game-name-title { font-size: 22px !important; }
          .game-cta { padding: 7px 10px !important; font-size: 11px !important; }
          .game-row-cta { padding: 7px 10px !important; font-size: 11px !important; }
          .home-logo { font-size: 48px !important; letter-spacing: 6px !important; }
          .home-section { margin-bottom: 6px !important; }
          .home-badge { margin-bottom: 24px !important; }
        }
        /* The narrowest phones: a long badge beside Play Again may wrap. */
        @media (max-width: 359px) {
          .game-badge { white-space: normal !important; }
          /* ...and a long name (KNOCKOUT, SCRAMBLE) beside See result / Play Again needs the room. */
          .game-row { column-gap: 10px !important; }
        }
      `}</style>

      <UserMenu />

      <main style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

      {/* ── Logo ── */}
      <div className="home-section" style={{ textAlign: 'center', marginBottom: 12, animation: 'riseIn 0.5s ease' }}>
        <h1 className="home-logo" style={{
          fontFamily: 'var(--font-display)',
          fontSize: 72, fontWeight: 800, letterSpacing: 10,
          color: 'var(--ink)', lineHeight: 1, margin: 0,
        }}>
          STREAKLE
        </h1>
        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: 4,
          color: 'var(--gold)', textTransform: 'uppercase', marginTop: 12,
        }}>
          Start your day with a puzzle
        </div>
      </div>

      {/* ── Today: progress for players, the daily promise for guests ── */}
      <div className="home-badge" style={{
        background: 'rgba(var(--gold-rgb),0.07)',
        border: '1px solid rgba(var(--gold-rgb),0.22)',
        borderRadius: 20, padding: '6px 16px',
        fontSize: 12, color: 'var(--gold)', fontWeight: 600,
        marginBottom: 44, animation: 'fadeIn 0.65s ease',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        {hasResults ? (
          <>
            <span>{doneToday} of {GAMES.length} done today</span>
            <span aria-hidden="true" style={{ width: 64, height: 5, borderRadius: 3, background: 'rgba(var(--gold-rgb),0.15)', overflow: 'hidden' }}>
              <span style={{ display: 'block', height: '100%', width: `${(doneToday / GAMES.length) * 100}%`, background: 'var(--gold)', borderRadius: 3, transition: 'width 0.6s ease' }} />
            </span>
          </>
        ) : (
          <>
            <span style={{
              display: 'inline-block', width: 7, height: 7,
              borderRadius: '50%', background: 'var(--gold)',
              animation: 'pulse 2s infinite',
            }} />
            New puzzles every day
          </>
        )}
      </div>

      {/* ── Game list, by group ── */}
      <nav aria-label="Games" style={{ width: '100%', maxWidth: 820, marginBottom: 60 }}>
        {GROUPS.map(group => {
          const games = GAMES.filter(g => g.group === group.key)
          return (
            <section key={group.key} aria-labelledby={`group-${group.key}`} style={{ marginBottom: 22 }}>
              <h2 id={`group-${group.key}`} className="home-group">{group.label}</h2>
              <div style={{
                border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden',
                boxShadow: '0 4px 24px rgba(0,0,0,0.35)',
              }}>
                {games.map((g, i) => {
                  const status = hasResults ? streaks[g.key] : undefined
                  return (
                    <GameRow key={g.key} game={g} isLast={i === games.length - 1} delayMs={GAMES.indexOf(g) * 60}
                      result={hasResults ? todayResults[g.key] : undefined} streak={status?.streak} atRisk={status?.atRisk} />
                  )
                })}
              </div>
            </section>
          )
        })}
      </nav>

      </main>

      {/* ── Footer ── */}
      <footer tabIndex={-1} style={{ textAlign: 'center', fontSize: 12 }}>
        <a href="/privacy" style={{ color: 'var(--text-2)', textDecoration: 'none', transition: 'color 0.15s' }}
          onMouseOver={e => e.currentTarget.style.color = 'var(--gold)'}
          onMouseOut={e => e.currentTarget.style.color = 'var(--text-2)'}
        >
          Privacy Policy / Politique de confidentialité
        </a>
        <div style={{ marginTop: 6, color: 'var(--muted)' }}>© 2026 Streakle. All rights reserved.</div>
      </footer>

      <AdAsk isPinned />
    </div>
  )
}

/**
 * One game on Home: icon, name + badge, description, today's status and streak
 * (players only), and the call to action.
 *
 * @param {object} props
 * @param {object} props.game - a GAMES entry
 * @param {boolean} props.isLast - last row of its group (no bottom rule)
 * @param {number} props.delayMs - entrance stagger
 * @param {boolean} [props.result] - today's result: true done, false tried, undefined unplayed
 * @param {number} [props.streak]
 * @param {boolean} [props.atRisk] - the streak ends unless today is played
 */
function GameRow({ game: g, isLast, delayMs, result, streak = 0, atRisk = false }) {
  const completed = result === true
  const failed    = result !== undefined && !completed
  return (
    <a
      href={g.path}
      className="game-row"
      style={{
        background: 'var(--surface)',
        borderLeft: `4px solid ${g.color}`,
        borderBottom: isLast ? 'none' : '1px solid var(--border)',
        padding: '11px 24px',
        gap: 18,
        animation: `fadeIn 0.4s ${delayMs}ms both ease`,
      }}
    >
      <div className="game-icon"><GameIcon game={g} size={34} /></div>

      {/* Name + badge */}
      <div className="game-name" style={{ width: 148, flexShrink: 0 }}>
        <div className="game-name-title" style={{
          fontFamily: 'var(--font-display)',
          fontSize: 28, fontWeight: 800, letterSpacing: 1.5,
          color: 'var(--ink)', lineHeight: 1,
        }}>{g.title}</div>
        <div className="game-badge" style={{
          marginTop: 4,
          display: 'inline-block',
          background: `${g.color}18`,
          border: `1px solid ${g.color}40`,
          borderRadius: 4, padding: '2px 8px',
          fontSize: 9, fontWeight: 700, color: g.accent,
          textTransform: 'uppercase', letterSpacing: 1.5, whiteSpace: 'nowrap',
        }}>{g.badge}</div>
      </div>

      {/* Description */}
      <div className="game-desc" style={{
        flex: 1,
        fontSize: 13, color: 'var(--muted)', lineHeight: 1.45,
      }}>{g.description}</div>

      {/* Status + streak — only rendered when there's something to show */}
      {(completed || failed || streak > 0) && (
        <div className="game-status" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0, minWidth: 52 }}>
          {completed && (
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--success-text)', letterSpacing: 0.3 }}>✓ Done</div>
          )}
          {failed && (
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--danger-text)', letterSpacing: 0.3 }}>✗ Tried</div>
          )}
          {/* At risk (today unplayed): an unlit flame and an hourglass, in the
              width the Play pill above it leaves on phones. */}
          {streak > 0 && (
            <div className="game-streak" style={{ fontSize: 11, fontWeight: 700, color: atRisk ? 'var(--text-2)' : 'var(--gold)' }}>
              <span aria-hidden="true">
                <span style={atRisk ? { filter: 'grayscale(1)', opacity: 0.6 } : undefined}>🔥</span> {streak}{atRisk && ' ⏳'}
              </span>
              <span className="sr-only">{streak}-day streak{atRisk && ', play today to keep it'}</span>
            </div>
          )}
        </div>
      )}

      {/* CTA */}
      <div
        className={completed ? 'game-cta' : 'game-cta game-row-cta'}
        style={{
          flexShrink: 0,
          background: completed ? 'rgba(var(--success-text-rgb),0.08)' : failed ? 'transparent' : 'var(--gold)',
          border: completed ? '1px solid rgba(var(--success-text-rgb),0.22)' : failed ? '1px solid rgba(var(--danger-text-rgb),0.3)' : 'none',
          borderRadius: 20, padding: '7px 16px',
          fontSize: 12, fontWeight: 700, letterSpacing: 0.4,
          color: completed ? 'var(--success-text)' : failed ? 'var(--danger-text)' : 'var(--bg)',
          whiteSpace: 'nowrap',
          transition: 'background 0.15s',
        }}
      >
        {/* The row opens today's game: once lost, its finished board and result. */}
        {completed ? 'Play Again →' : failed ? 'See result →' : 'Play →'}
      </div>
    </a>
  )
}
