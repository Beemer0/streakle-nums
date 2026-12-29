import { useMemo, useState } from 'react'
import Avatar from './Avatar'
import PoolDialog from './PoolDialog'
import { deriveBelt, formRanking } from './scoring'
import { gradedEvents } from './events'
import { plural } from './format'
import { GOLD, CARD, BORDER, INK, MUTED } from './styles'

const FORM_EVENTS = 6

const HOW = {
  claimed: 'claimed the vacant belt',
  defended: 'defended the belt',
  dethroned: 'took the belt',
  forfeited: 'took the vacant belt (champ sat out)',
}

function LineageModal({ lineage, nameOf, onClose }) {
  return (
    <PoolDialog title="BELT LINEAGE" label="Belt lineage" headGap={10} onClose={onClose}>
      {lineage.map((l, i) => (
        <div key={l.eventId} style={{ padding: '7px 0', borderBottom: i < lineage.length - 1 ? '1px solid rgba(var(--border-rgb),0.6)' : 'none', fontSize: 13 }}>
          <b style={{ color: l.how === 'defended' ? INK : GOLD }}>{nameOf(l.user_id)}</b>{' '}
          <span style={{ color: MUTED }}>{HOW[l.how]}</span>
          <div style={{ fontSize: 11, color: MUTED, marginTop: 1 }}>{l.name}</div>
        </div>
      ))}
    </PoolDialog>
  )
}

function BeltBanner({ belt, nameOf }) {
  const [showLineage, setShowLineage] = useState(false)
  return (
    <div style={{ background: CARD, border: `1px solid ${GOLD}`, borderRadius: 12, padding: '14px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 26, flexShrink: 0 }}>🏆</span>
      {belt.champion ? (
        <>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: GOLD, textTransform: 'uppercase' }}>Pool champion</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {nameOf(belt.champion)}
            </div>
            <div style={{ fontSize: 11, color: MUTED }}>{plural(belt.defenses, 'defense')}</div>
          </div>
          <button type="button" onClick={() => setShowLineage(true)} style={{ background: 'none', border: `1px solid ${BORDER}`, borderRadius: 6, color: GOLD, cursor: 'pointer', fontSize: 11, fontWeight: 700, padding: '4px 10px', flexShrink: 0 }}>
            Lineage
          </button>
        </>
      ) : (
        <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.5 }}>
          The belt is vacant — win the first event to claim it. Defend it on ties;
          lose it to anyone who outscores you.
        </div>
      )}
      {showLineage && <LineageModal lineage={belt.lineage} nameOf={nameOf} onClose={() => setShowLineage(false)} />}
    </div>
  )
}

function StandingsTable({ title, rows, roster, nameOf, meId, empty }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: GOLD, textTransform: 'uppercase', marginBottom: 8 }}>{title}</div>
      {rows.length === 0 && <div style={{ fontSize: 13, color: MUTED }}>{empty}</div>}
      {rows.map((r, i) => (
        <div key={r.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: CARD, border: `1px solid ${r.user_id === meId ? GOLD : BORDER}`, borderRadius: 10, padding: '8px 12px', marginBottom: 6 }}>
          <span style={{ width: 18, textAlign: 'center', fontSize: 13, fontWeight: 800, color: i === 0 ? GOLD : MUTED, flexShrink: 0 }}>{i + 1}</span>
          <Avatar member={roster.find(m => m.user_id === r.user_id)} />
          <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {nameOf(r.user_id)}{r.user_id === meId && <span style={{ color: MUTED, fontWeight: 600 }}> (you)</span>}
          </span>
          <span style={{ fontSize: 11, color: MUTED, flexShrink: 0 }}>{r.sub}</span>
          <span style={{ fontSize: 16, fontWeight: 800, color: GOLD, flexShrink: 0, minWidth: 34, textAlign: 'right' }}>{r.pts}</span>
        </div>
      ))}
    </div>
  )
}

const pointsRows = (ranking) =>
  ranking.map(r => ({ user_id: r.user_id, pts: r.points, sub: plural(r.events, 'event') }))

// The belt, the shown event's leaderboard (partial grading included), and the
// all-time and form tables, which only count fully graded events.
export default function Standings({ event, hasStarted, ranking, events, fights, picks, roster, meId }) {
  const graded = useMemo(() => gradedEvents(events, fights, picks), [events, fights, picks])
  const nameOf = (id) => roster.find(m => m.user_id === id)?.display_name ?? 'Player'
  const people = { roster, nameOf, meId }
  const stage = graded.some(g => g.id === event?.id) ? '' : hasStarted ? ' · live' : ' · picks in'

  return (
    <div style={{ width: '100%' }}>
      <BeltBanner belt={deriveBelt(graded)} nameOf={nameOf} />
      {ranking.length > 0 && (
        <StandingsTable
          title={`${event.name}${stage}`}
          rows={ranking.map(r => ({ user_id: r.user_id, pts: r.total, sub: plural(r.winners, 'winner') }))}
          {...people}
        />
      )}
      <StandingsTable
        title="All-time" rows={pointsRows(formRanking(graded, graded.length))} {...people}
        empty="Nothing scored yet — the first graded event starts the count."
      />
      {graded.length > 1 && (
        <StandingsTable title={`Form · last ${FORM_EVENTS} events`} rows={pointsRows(formRanking(graded, FORM_EVENTS))} {...people} />
      )}
    </div>
  )
}
