import FightCard from './FightCard'
import { TZ_ABBR, fmtDay, fmtTime, fmtShort } from './format'
import { GOLD, CARD, BORDER, INK, MUTED, RED } from './styles'

export function EventChips({ events, shownId, onSelect }) {
  return (
    <div role="group" aria-label="Events" className="oc-chips" style={{ justifyContent: 'center', marginBottom: 14 }}>
      {events.map(ev => {
        const isShown = ev.id === shownId
        return (
          <button key={ev.id} type="button" aria-pressed={isShown} onClick={() => onSelect(ev.id)} className="oc-chip" style={{
            background: isShown ? 'rgba(var(--gold-rgb),0.15)' : 'none',
            border: `1px solid ${isShown ? GOLD : BORDER}`,
            borderRadius: 16, color: isShown ? GOLD : MUTED,
            cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: '5px 12px',
          }}>
            {ev.name} · {fmtShort(ev.starts_at)}
          </button>
        )
      })}
    </div>
  )
}

// One event's card: its name and time, then a card per fight. `actions` are
// usePickWrites' writes; `openFight` is the fight showing everyone's picks.
export default function EventView({ event, fights, picks, hasStarted, openFight, onToggleFight, actions, roster, meId, scores }) {
  const mineOn = new Map(picks.filter(p => p.user_id === meId).map(p => [p.fight_id, p]))
  const pickable = fights.filter(f => !f.scratched)
  const pickedCount = pickable.filter(f => mineOn.has(f.id)).length
  const hasLock = [...mineOn.values()].some(p => p.is_lock)

  return (
    <div style={{ width: '100%' }}>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, letterSpacing: 1, color: INK }}>{event.name}</div>
        <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>
          {fmtDay(event.starts_at)} · {fmtTime(event.starts_at)}{TZ_ABBR ? ` ${TZ_ABBR}` : ''}
        </div>
        <div style={{ fontSize: 12, color: hasStarted ? RED : MUTED, marginTop: 6 }}>
          {hasStarted
            ? 'Event started — picks are locked and everyone\'s are visible'
            : <>Picks lock at the event start · You've picked <b style={{ color: GOLD }}>{pickedCount}</b> of <b style={{ color: GOLD }}>{pickable.length}</b> fights</>}
        </div>
        {!hasStarted && !hasLock && pickable.length > 0 && (
          <div style={{ fontSize: 11, color: MUTED, marginTop: 3 }}>Don't forget your ★ Lock of the Night (one pick, double points)</div>
        )}
      </div>

      {fights.length === 0 && (
        <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '18px 22px', textAlign: 'center', fontSize: 13, color: MUTED }}>
          The card hasn't been announced yet — check back soon.
        </div>
      )}

      {fights.map(f => (
        <FightCard
          key={f.id} fight={f} mine={mineOn.get(f.id)} hasStarted={hasStarted}
          isOpen={openFight === f.id} onToggle={() => onToggleFight(f)}
          actions={actions} roster={roster} meId={meId} picks={picks} scores={scores}
        />
      ))}
    </div>
  )
}
