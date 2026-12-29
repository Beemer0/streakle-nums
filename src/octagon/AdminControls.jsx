import { GOLD, CARD, BORDER, MUTED, RED, adminField } from './styles'

export function AdminCard({ title, style, children }) {
  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '14px 16px', marginBottom: 16, ...style }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: GOLD, textTransform: 'uppercase', marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  )
}

// `label` is the field's accessible name (the placeholder vanishes on input).
export function Field({ label, value, onChange, ...rest }) {
  return (
    <input
      value={value} onChange={e => onChange(e.target.value)}
      aria-label={label} className="oc-field" style={adminField} {...rest}
    />
  )
}

// `isPrimary` styles a main action gold; `isPressed` makes the button a
// toggle (gold when on, announced as pressed / not pressed); `label` names it
// when its text is a symbol or needs context.
export function SmallButton({ ref, onClick, isDanger, isPrimary, isPressed, isExpanded, label, children }) {
  const isOn = isPrimary || isPressed === true
  return (
    <button ref={ref} type="button" onClick={onClick} aria-pressed={isPressed} aria-expanded={isExpanded} aria-label={label} style={{
      background: isOn ? 'rgba(var(--gold-rgb),0.18)' : 'none',
      border: `1px solid ${isDanger ? 'var(--danger-border)' : isOn ? GOLD : BORDER}`, borderRadius: 8,
      color: isDanger ? RED : isOn ? GOLD : MUTED, cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: '5px 10px',
    }}>
      {children}
    </button>
  )
}
