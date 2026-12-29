import { Field, SmallButton } from './AdminControls'
import { MUTED } from './styles'

// The fields of the admin's add and edit forms (see fightForm.js).
export default function FightFields({ form, onChange, autoFocus }) {
  const set = (patch) => onChange({ ...form, ...patch })
  const favorites = [['', 'None'], ['a', form.a.trim() || 'A'], ['b', form.b.trim() || 'B']]
  return (
    <>
      <div style={{ display: 'flex', gap: 6 }}>
        <Field label="Fighter A" placeholder="Fighter A" value={form.a} onChange={a => set({ a })} autoFocus={autoFocus} />
        <Field label="Fighter B" placeholder="Fighter B" value={form.b} onChange={b => set({ b })} />
      </div>
      <Field label="Weight class" placeholder="Weight class — e.g. Lightweight" value={form.wc} onChange={wc => set({ wc })} />
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        <span style={{ fontSize: 11, color: MUTED }}>Rounds</span>
        {[3, 5].map(rounds => (
          <SmallButton key={rounds} label={`${rounds} rounds`} isPressed={form.rounds === rounds} onClick={() => set({ rounds })}>{rounds}</SmallButton>
        ))}
        <span style={{ fontSize: 11, color: MUTED, marginLeft: 8 }}>Favorite</span>
        {favorites.map(([favorite, name]) => (
          <SmallButton key={favorite} label={`Favorite: ${name}`} isPressed={form.favorite === favorite} onClick={() => set({ favorite })}>{name}</SmallButton>
        ))}
      </div>
    </>
  )
}
