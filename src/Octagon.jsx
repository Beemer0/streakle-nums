import { useState, useEffect, useMemo, useRef } from 'react'
import { useAuth } from './AuthContext'
import PoolLoadError from './PoolLoadError'
import { useSeo, PAGE_SEO } from './seo'
import PoolFrame from './octagon/PoolFrame'
import JoinForm, { SignedOutCard } from './octagon/JoinForm'
import EventView, { EventChips } from './octagon/EventView'
import Standings from './octagon/Standings'
import AdminPanel from './octagon/AdminPanel'
import { usePool } from './octagon/usePool'
import { usePickWrites } from './octagon/usePickWrites'
import { useFlash } from './octagon/useFlash'
import { useNow } from './octagon/useClock'
import { defaultEvent, fightsOf, rankEvent, startTime } from './octagon/events'
import { GOLD, CARD, BORDER, MUTED } from './octagon/styles'

export default function Octagon() {
  useSeo(PAGE_SEO.octagon)
  const { user } = useAuth()
  if (!user) return <PoolFrame><SignedOutCard /></PoolFrame>
  // Keyed: another account on the same page starts from nothing.
  return <Pool key={user.id} userId={user.id} />
}

function Pool({ userId }) {
  const now = useNow()
  const pool = usePool(userId, now)
  const [flash, showFlash] = useFlash()
  const contentRef = useRef(null)

  const screen = pool.status !== 'ready' ? pool.status : pool.isMember ? 'member' : 'join'
  useFocusHandoff(screen, contentRef)

  return (
    <PoolFrame flash={flash} contentRef={contentRef}>
      {screen === 'loading' && <div style={{ marginTop: 64, fontSize: 14, color: MUTED }}>Loading the pool…</div>}
      {screen === 'failed' && <PoolLoadError failures={pool.failures} onRetry={pool.retry} isRetrying={pool.isRetrying} />}
      {screen === 'join' && <JoinForm onJoin={pool.join} />}
      {screen === 'member' && <MemberView pool={pool} userId={userId} now={now} showFlash={showFlash} />}
    </PoolFrame>
  )
}

// A retry or a join that works takes away the button that had focus: focus
// moves to the page's content, unless the player has put it somewhere else.
function useFocusHandoff(screen, contentRef) {
  const shownScreen = useRef(screen)
  useEffect(() => {
    const previous = shownScreen.current
    shownScreen.current = screen
    if (previous === screen || previous === 'loading') return
    const focused = document.activeElement
    if (!focused?.isConnected || focused === document.body) contentRef.current?.focus()
  }, [screen, contentRef])
}

function MemberView({ pool, userId, now, showFlash }) {
  const { roster, events, fights, picks } = pool
  const [view, setView] = useState('event')
  const [chosenId, setChosenId] = useState(null) // the event the player picked or the admin changed, if any
  const [openFight, setOpenFight] = useState(null)
  const actions = usePickWrites({ ...pool, userId, showFlash })
  const isAdmin = !!roster.find(r => r.user_id === userId)?.is_admin

  const event = useMemo(
    () => events.find(e => e.id === chosenId) ?? defaultEvent(events, fights, now),
    [events, fights, chosenId, now])
  const evFights = useMemo(() => (event ? fightsOf(event, fights) : []), [event, fights])
  const evPicks = useMemo(() => picks.filter(p => p.event_id === event?.id), [event, picks])
  // Live scores for the shown event (partial grading included).
  const { scores, ranking } = useMemo(() => rankEvent(evPicks, evFights), [evPicks, evFights])
  const hasStarted = !!event && startTime(event) <= now

  const tabs = [
    ['event', 'Event'],
    ['board', 'Standings'],
    ...(isAdmin ? [['admin', 'Admin']] : []),
  ]

  return (
    <>
      <div role="group" aria-label="View" style={{ display: 'flex', gap: 8, marginTop: 14, marginBottom: 18 }}>
        {tabs.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} style={{
            background: view === key ? GOLD : 'none',
            border: `1px solid ${view === key ? GOLD : BORDER}`,
            borderRadius: 20, color: view === key ? 'var(--bg)' : GOLD,
            cursor: 'pointer', fontSize: 13, fontWeight: 700, padding: '6px 18px',
            transition: 'background 0.15s',
          }}>
            {label}
          </button>
        ))}
      </div>

      {events.length === 0 && view !== 'admin' && (
        <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '20px 24px', maxWidth: 420, width: '90%', textAlign: 'center', fontSize: 13, color: MUTED, lineHeight: 1.65 }}>
          No event on the card yet.
          {isAdmin && <> Head to the <b style={{ color: GOLD }}>Admin</b> tab to create the first one.</>}
        </div>
      )}

      {events.length > 1 && view !== 'board' && <EventChips events={events} shownId={event.id} onSelect={setChosenId} />}

      {view === 'event' && event && (
        <EventView
          event={event} fights={evFights} picks={evPicks} scores={scores} hasStarted={hasStarted}
          openFight={openFight} onToggleFight={f => setOpenFight(id => (id === f.id ? null : f.id))}
          actions={actions} roster={roster} meId={userId}
        />
      )}

      {view === 'board' && (
        <Standings
          event={event} hasStarted={hasStarted} ranking={ranking}
          events={events} fights={fights} picks={picks} roster={roster} meId={userId}
        />
      )}

      {view === 'admin' && isAdmin && (
        <AdminPanel
          pool={pool} event={event} fights={evFights} hasStarted={hasStarted}
          onSelect={setChosenId} showFlash={showFlash}
        />
      )}
    </>
  )
}
