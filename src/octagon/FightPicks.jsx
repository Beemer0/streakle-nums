import Avatar from './Avatar'
import { METHOD_LABELS } from './scoring'
import { fightLabel } from './format'
import { GOLD, BORDER, INK, MUTED, GREEN, RED } from './styles'

// Screen-reader words for a graded layer; the visible cue is a ✓/✗ glyph,
// so colour is never the only sign of a hit or a miss.
const heard = (hit) => <span className="sr-only">{hit ? ', correct' : ', wrong'}</span>

// The admin grades a fight one field at a time (winner, then method, then
// round) and members poll in between, so a bonus layer only gets a verdict
// once nothing still to be entered could change it: a missed winner sinks
// every bonus; otherwise the method needs the fight's method, and the round
// needs a decision or a finish's round.
const methodDecided = (f, winnerHit) => !winnerHit || f.method != null
const roundDecided = (f, winnerHit) => !winnerHit || f.method === 'dec'
  || ((f.method === 'ko' || f.method === 'sub') && f.end_round != null)

// One player's pick. `result` is its score once the fight has a winner; a
// draw or no contest gives nobody one, so its picks carry no verdict.
function PickSummary({ fight: f, pick: p, result: r, isVoid }) {
  if (!p) return <span style={{ color: MUTED, fontSize: 12 }}>No pick</span>
  const nameColour = isVoid ? MUTED : !r ? INK : r.winnerHit ? GREEN : RED
  const bonus = (hit) => ({ color: hit ? GREEN : MUTED, fontWeight: 600, fontSize: 12 })
  return (
    <span style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
      {p.is_lock && (
        <span style={{ color: GOLD }}><span aria-hidden="true">★</span><span className="sr-only">Lock of the Night:</span></span>
      )}
      <span style={{ color: nameColour }}>
        {r && <span aria-hidden="true">{r.winnerHit ? '✓ ' : '✗ '}</span>}
        {p.winner === 'a' ? f.fighter_a : f.fighter_b}
        {r && heard(r.winnerHit)}
      </span>
      {p.method && (
        <span style={bonus(r?.methodHit)}>
          {METHOD_LABELS[p.method]}
          {r?.methodHit && <span aria-hidden="true"> ✓</span>}
          {r && methodDecided(f, r.winnerHit) && heard(r.methodHit)}
        </span>
      )}
      {p.round != null && (
        <span style={bonus(r?.roundHit)}>
          <span aria-hidden="true">R{p.round}</span><span className="sr-only">Round {p.round}</span>
          {r?.roundHit && <span aria-hidden="true"> ✓</span>}
          {r && roundDecided(f, r.winnerHit) && heard(r.roundHit)}
        </span>
      )}
      {r && (
        <span style={{ color: r.points > 0 ? GOLD : MUTED, fontWeight: 800, fontSize: 12, minWidth: 28, textAlign: 'right' }}>
          {r.points > 0 ? `+${r.points}` : '0'}<span className="sr-only"> points</span>
        </span>
      )}
    </span>
  )
}

// Everyone's picks on one fight, the viewer's first.
export default function FightPicks({ id, fight: f, roster, meId, picks, scores }) {
  const byUser = new Map(picks.filter(p => p.fight_id === f.id).map(p => [p.user_id, p]))
  const members = [...roster].sort((a, b) =>
    a.user_id === meId ? -1 : b.user_id === meId ? 1 : 0)
  const isVoid = f.winner === 'draw' || f.winner === 'nc'

  return (
    <div id={id} role="region" aria-label={`Everyone's picks: ${fightLabel(f)}`} style={{ borderTop: `1px solid ${BORDER}`, marginTop: 10, paddingTop: 8 }} onClick={e => e.stopPropagation()}>
      {isVoid && (
        <div style={{ fontSize: 12, color: MUTED, marginBottom: 4 }}>
          {f.winner === 'draw' ? 'Draw' : 'No contest'} — this fight scores nobody
        </div>
      )}
      <ul role="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {members.map(mem => (
          <li key={mem.user_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
            <Avatar member={mem} />
            <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {mem.display_name ?? 'Player'}{mem.user_id === meId && <span style={{ color: MUTED, fontWeight: 600 }}> (you)</span>}
            </div>
            <PickSummary
              fight={f} pick={byUser.get(mem.user_id)} isVoid={isVoid}
              result={isVoid ? undefined : scores[mem.user_id]?.byFight[f.id]}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
