import { useId, useRef, useState } from 'react'
import FightPicks from './FightPicks'
import { METHOD_LABELS, POINTS } from './scoring'
import { boutLabel, fightLabel } from './format'
import { GOLD, CARD, BORDER, INK, MUTED, GREEN, RED } from './styles'

function FighterButton({ fight: f, side, isPicked, isClosed, onPick }) {
  const underdog = f.favorite && f.favorite !== side
  return (
    <button
      type="button"
      className="oc-fbtn"
      aria-pressed={isPicked}
      onClick={onPick}
      disabled={isClosed}
      style={{
        background: isPicked ? GOLD : 'var(--bg)',
        border: `1px solid ${isPicked ? GOLD : BORDER}`,
        borderRadius: 10, padding: '12px 6px', cursor: isClosed ? 'default' : 'pointer',
        color: isPicked ? 'var(--bg)' : INK, fontSize: 14, fontWeight: 700,
        pointerEvents: isClosed ? 'none' : 'auto',
        opacity: f.scratched ? 0.45 : 1, transition: 'background 0.15s',
      }}
    >
      <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{side === 'a' ? f.fighter_a : f.fighter_b}</div>
      {underdog && (
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, color: isPicked ? 'var(--bg)' : GOLD, marginTop: 2 }}>
          UNDERDOG +{POINTS.underdog}
        </div>
      )}
    </button>
  )
}

const lockButtonStyle = (isOn) => ({
  background: isOn ? 'rgba(var(--gold-rgb),0.18)' : 'none',
  border: `1px solid ${isOn ? GOLD : BORDER}`, borderRadius: 14,
  color: isOn ? GOLD : MUTED, cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: '5px 12px',
})

function Chip({ isOn, onClick, children }) {
  return (
    <button type="button" aria-pressed={isOn} onClick={onClick} className="oc-chip" style={lockButtonStyle(isOn)}>
      {children}
    </button>
  )
}

// What a picked fight adds before the start: method, round and the Lock.
function PickExtras({ fight: f, mine, actions }) {
  const uid = useId()
  const isFinish = mine.method === 'ko' || mine.method === 'sub'
  return (
    <div onClick={e => e.stopPropagation()} style={{ marginTop: 10 }}>
      <div role="group" aria-labelledby={`${uid}-method`} className="oc-chips" style={{ alignItems: 'center' }}>
        <span id={`${uid}-method`} style={{ fontSize: 11, color: MUTED, marginRight: 2 }}>Method +{POINTS.method}</span>
        {['ko', 'sub', 'dec'].map(m => (
          <Chip key={m} isOn={mine.method === m} onClick={() => actions.pickMethod(f, m)}>{METHOD_LABELS[m]}</Chip>
        ))}
      </div>
      {isFinish && (
        <div role="group" aria-labelledby={`${uid}-round`} className="oc-chips" style={{ alignItems: 'center', marginTop: 6 }}>
          <span id={`${uid}-round`} style={{ fontSize: 11, color: MUTED, marginRight: 2 }}>Round +{POINTS.round}</span>
          {Array.from({ length: f.rounds }, (_, i) => i + 1).map(r => (
            <Chip key={r} isOn={mine.round === r} onClick={() => actions.pickRound(f, r)}>{`R${r}`}</Chip>
          ))}
        </div>
      )}
      <div style={{ marginTop: 8 }}>
        <button type="button" aria-pressed={!!mine.is_lock} onClick={() => actions.toggleLock(f)} style={lockButtonStyle(mine.is_lock)}>
          <span aria-hidden="true">★ </span>Lock of the Night ×2<span aria-hidden="true">{mine.is_lock ? ' — on' : ''}</span>
        </button>
      </div>
    </div>
  )
}

// A scratched fight's picks are void, but a Lock on one still counts as the
// event's one Lock until it is taken back.
function ScratchedNote({ canFreeLock, onFreeLock }) {
  const [isFreed, setIsFreed] = useState(false)
  const noteRef = useRef(null)
  const freeLock = async () => {
    noteRef.current.focus() // the button goes away
    setIsFreed(true)
    if (!(await onFreeLock())) setIsFreed(false)
  }
  return (
    <>
      <div ref={noteRef} tabIndex={-1} style={{ fontSize: 12, color: MUTED, marginTop: 8 }}>
        Scratched from the card — picks on this fight are void.
        {isFreed && ' You took your Lock back.'}
      </div>
      {canFreeLock && (
        <button type="button" onClick={freeLock} style={{ ...lockButtonStyle(true), marginTop: 8 }}>
          <span aria-hidden="true">★ </span>Free your Lock of the Night
        </button>
      )}
    </>
  )
}

function ResultLine({ fight: f }) {
  if (f.winner === 'draw' || f.winner === 'nc') {
    return <span style={{ color: MUTED }}>{f.winner === 'draw' ? 'Draw' : 'No contest'} — nobody scores</span>
  }
  return (
    <span style={{ color: GREEN }}>
      ✓ {f.winner === 'a' ? f.fighter_a : f.fighter_b}
      {f.method && <span style={{ color: INK }}> · {METHOD_LABELS[f.method]}</span>}
      {f.end_round && (f.method === 'ko' || f.method === 'sub') && <span style={{ color: INK }}> · R{f.end_round}</span>}
    </span>
  )
}

// Once the event starts, tapping anywhere on the card shows everyone's
// picks (a pointer convenience); the ▾ button is the real disclosure
// control, so the card itself is never a role=button around other buttons.
export default function FightCard({ fight: f, mine, hasStarted, isOpen, onToggle, actions, roster, meId, picks, scores }) {
  const panelId = useId()
  const canOpen = hasStarted && !f.scratched
  const isPickable = !hasStarted && !f.scratched

  return (
    <div
      role="group"
      aria-label={`${boutLabel(f)}: ${fightLabel(f)}`}
      onClick={canOpen ? onToggle : undefined}
      style={{
        background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12,
        padding: '12px 14px', marginBottom: 10, cursor: canOpen ? 'pointer' : 'default',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, color: GOLD, textTransform: 'uppercase', flexShrink: 0 }}>{boutLabel(f)}</span>
        <span style={{ fontSize: 11, color: MUTED, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {f.weight_class}{f.weight_class ? ' · ' : ''}{f.rounds} rounds
        </span>
        {f.scratched && <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: RED, flexShrink: 0 }}>SCRATCHED</span>}
        {mine?.is_lock && !f.scratched && (
          <span title="Lock of the Night" style={{ fontSize: 12, color: GOLD, flexShrink: 0 }}>
            <span aria-hidden="true">★ ×2</span><span className="sr-only">Lock of the Night</span>
          </span>
        )}
        {canOpen && (
          <button
            type="button"
            aria-label={`Everyone's picks: ${fightLabel(f)}`}
            aria-expanded={isOpen}
            aria-controls={isOpen ? panelId : undefined}
            onClick={e => { e.stopPropagation(); onToggle() }}
            style={{ background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: 12, lineHeight: 1, padding: '6px 9px', margin: '-6px -9px', flexShrink: 0 }}
          >
            {isOpen ? '▴' : '▾'}
          </button>
        )}
      </div>

      <div className="oc-fighters">
        {['a', 'b'].map(side => (
          <FighterButton
            key={side} fight={f} side={side} isPicked={mine?.winner === side}
            isClosed={!isPickable} onPick={() => actions.pickWinner(f, side)}
          />
        ))}
      </div>

      {f.scratched && <ScratchedNote canFreeLock={!hasStarted && !!mine?.is_lock} onFreeLock={() => actions.freeLock(f)} />}

      {f.winner && !f.scratched && (
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 10 }}><ResultLine fight={f} /></div>
      )}

      {isPickable && mine && <PickExtras fight={f} mine={mine} actions={actions} />}

      {isPickable && !mine && (
        <div style={{ fontSize: 11, color: MUTED, marginTop: 8 }}>
          Tap a fighter to pick · winner {POINTS.winner} pts, bonuses after
        </div>
      )}

      {canOpen && !isOpen && (
        <div style={{ fontSize: 12, color: MUTED, marginTop: 8 }}>Tap to see everyone's picks</div>
      )}

      {canOpen && isOpen && (
        <FightPicks id={panelId} fight={f} roster={roster} meId={meId} picks={picks} scores={scores} />
      )}
    </div>
  )
}
