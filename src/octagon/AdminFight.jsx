import { useRef, useState } from 'react'
import FightFields from './FightFields'
import { SmallButton } from './AdminControls'
import { readFightForm, toFightForm } from './fightForm'
import { METHOD_LABELS, isFinish } from './scoring'
import { boutLabel, fightLabel } from './format'
import { GOLD, CARD, BORDER, INK, MUTED } from './styles'

const NO_RESULT = { winner: null, method: null, end_round: null }

function EditFight({ fight: f, onSave, onClose, showFlash }) {
  const [form, setForm] = useState(() => toFightForm(f))
  const isSaving = useRef(false)

  const handleSave = async () => {
    if (isSaving.current) return
    const { fields, error } = readFightForm(form)
    if (error) { showFlash(error); return }
    isSaving.current = true
    const isSaved = await onSave(fields)
    isSaving.current = false
    if (isSaved) onClose()
  }

  return (
    <div role="group" aria-label={`Edit ${fightLabel(f)}`} style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 10, marginBottom: 10 }}>
      <FightFields form={form} onChange={setForm} autoFocus />
      <div style={{ fontSize: 11, color: MUTED, marginBottom: 8, lineHeight: 1.5 }}>
        Picks stay with their side. To replace a fighter, scratch this fight and add a new one.
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <SmallButton isPrimary onClick={handleSave}>Save</SmallButton>
        <SmallButton onClick={onClose}>Cancel</SmallButton>
      </div>
    </div>
  )
}

// Winner, then (for a decided fight) method, then (for a finish) round. A
// second tap on any of them takes it back.
function GradeButtons({ fight: f, onUpdate }) {
  const isDecided = f.winner === 'a' || f.winner === 'b'

  const setWinner = (winner) => {
    if (f.winner === winner) onUpdate(NO_RESULT)
    else onUpdate(winner === 'a' || winner === 'b' ? { winner } : { ...NO_RESULT, winner })
  }
  // Only a finish keeps its round: the round buttons go with it, so one left
  // behind could be neither seen nor cleared.
  const setMethod = (method) => {
    const next = f.method === method ? null : method
    onUpdate({ method: next, end_round: isFinish(next) ? f.end_round : null })
  }
  const winners = [['a', f.fighter_a, `Winner: ${f.fighter_a}`], ['b', f.fighter_b, `Winner: ${f.fighter_b}`], ['draw', 'Draw'], ['nc', 'NC', 'NC (no contest)']]

  return (
    <>
      {!f.scratched && (
        <div className="oc-chips" style={{ alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: MUTED }}>Winner</span>
          {winners.map(([winner, name, label]) => (
            <SmallButton key={winner} label={label} isPressed={f.winner === winner} onClick={() => setWinner(winner)}>{name}</SmallButton>
          ))}
        </div>
      )}
      {isDecided && (
        <div className="oc-chips" style={{ alignItems: 'center', marginTop: 6 }}>
          <span style={{ fontSize: 11, color: MUTED }}>Method</span>
          {['ko', 'sub', 'dec'].map(m => (
            <SmallButton key={m} label={`Method: ${METHOD_LABELS[m]}`} isPressed={f.method === m} onClick={() => setMethod(m)}>{METHOD_LABELS[m]}</SmallButton>
          ))}
          {isFinish(f.method) && (
            <>
              <span style={{ fontSize: 11, color: MUTED, marginLeft: 6 }}>Round</span>
              {Array.from({ length: f.rounds }, (_, i) => i + 1).map(r => (
                <SmallButton key={r} label={`Ended in round ${r}`} isPressed={f.end_round === r} onClick={() => onUpdate({ end_round: f.end_round === r ? null : r })}>{r}</SmallButton>
              ))}
            </>
          )}
        </div>
      )}
    </>
  )
}

export default function AdminFight({ fight: f, onUpdate, onDelete, askingKey, confirmTap, showFlash }) {
  const [isEditing, setIsEditing] = useState(false)
  const editRef = useRef(null)
  const deleteKey = `fight-${f.id}`
  const isAsking = askingKey === deleteKey

  // The form takes its focused button with it.
  const closeEdit = () => {
    setIsEditing(false)
    editRef.current?.focus()
  }

  return (
    <div style={{ background: CARD, border: `1px solid ${f.winner ? 'rgba(var(--success-text-rgb),0.35)' : BORDER}`, borderRadius: 12, padding: '10px 14px', marginBottom: 8, opacity: f.scratched ? 0.6 : 1 }}>
      {/* On a phone the buttons take their own line, or they'd squeeze the names out. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, color: GOLD, textTransform: 'uppercase', flexShrink: 0 }}>{boutLabel(f)}</span>
        <span style={{ flex: '1 1 140px', minWidth: 0, fontSize: 13, fontWeight: 700, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {fightLabel(f)}
          {f.favorite && <span style={{ color: MUTED, fontWeight: 400, fontSize: 11 }}> · fav: {f.favorite === 'a' ? f.fighter_a : f.fighter_b}</span>}
        </span>
        <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
          <SmallButton ref={editRef} label={`Edit ${fightLabel(f)}`} isExpanded={isEditing} onClick={() => setIsEditing(open => !open)}>Edit</SmallButton>
          {/* One stable name, pressed while scratched (a toggle's name never flips). */}
          <SmallButton isPressed={!!f.scratched} onClick={() => onUpdate(f, { scratched: !f.scratched })}>Scratch</SmallButton>
          <SmallButton isDanger label={`${isAsking ? 'Sure? ' : ''}Delete ${fightLabel(f)}`} onClick={() => confirmTap(deleteKey, () => onDelete(f))}>
            {isAsking ? 'Sure?' : '✕'}
          </SmallButton>
        </div>
      </div>
      {isEditing && <EditFight fight={f} onSave={fields => onUpdate(f, fields)} onClose={closeEdit} showFlash={showFlash} />}
      <GradeButtons fight={f} onUpdate={patch => onUpdate(f, patch)} />
    </div>
  )
}
