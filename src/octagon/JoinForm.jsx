import { useState, useId } from 'react'
import { GOLD, CARD, BORDER, MUTED, RED } from './styles'

const cardStyle = { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: '36px 32px', maxWidth: 340, width: '90%', textAlign: 'center', marginTop: 48 }
const titleStyle = { fontSize: 18, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }

export function SignedOutCard() {
  return (
    <div style={{ ...cardStyle, animation: 'slideUp 0.4s ease' }}>
      <div style={{ fontSize: 32, marginBottom: 10 }}>🥊</div>
      <div style={titleStyle}>Private UFC pick'em</div>
      <div style={{ fontSize: 13, color: MUTED, marginBottom: 24, lineHeight: 1.6 }}>
        Pick winners for every PPV main card, steal the belt from your friends,
        defend it event after event. Sign in to join.
      </div>
      <a href="/login" style={{ display: 'block', background: GOLD, color: 'var(--bg)', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
        Sign in
      </a>
    </div>
  )
}

const ERRORS = {
  wrong: 'Wrong code — try again',
  failed: 'Couldn\'t check the code — check your connection and try again',
}

// `onJoin(code)` resolves to 'joined', 'wrong' or 'failed'.
export default function JoinForm({ onJoin }) {
  const [code, setCode] = useState('')
  const [state, setState] = useState('idle') // idle | busy | wrong | failed
  const errId = useId()
  const error = ERRORS[state]
  const isWrong = state === 'wrong'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!code.trim() || state === 'busy') return
    setState('busy')
    const result = await onJoin(code.trim())
    setState(result === 'joined' ? 'idle' : result)
  }

  return (
    <form onSubmit={handleSubmit} style={{ ...cardStyle, animation: isWrong ? 'shake 0.45s ease' : 'slideUp 0.4s ease' }}>
      <div style={{ fontSize: 32, marginBottom: 10 }}>🥊</div>
      <div style={titleStyle}>Join the pool</div>
      <div style={{ fontSize: 13, color: MUTED, marginBottom: 20, lineHeight: 1.6 }}>
        Enter the invite code you got from the pool admin.
      </div>
      <input
        value={code}
        onChange={e => { setCode(e.target.value); if (error) setState('idle') }}
        placeholder="Invite code"
        aria-label="Invite code"
        aria-invalid={isWrong}
        aria-describedby={error ? errId : undefined}
        autoFocus
        className="oc-field"
        style={{ width: '100%', boxSizing: 'border-box', background: 'var(--bg)', border: `2px solid ${isWrong ? 'var(--danger)' : BORDER}`, borderRadius: 8, color: 'var(--ink)', fontSize: 15, padding: '10px 14px', textAlign: 'center', letterSpacing: 1, marginBottom: 8 }}
      />
      {error && <div id={errId} role="alert" style={{ fontSize: 12, color: RED, marginBottom: 8 }}>{error}</div>}
      {/* Stays enabled while the code is checked, or it would drop its focus. */}
      <button type="submit" disabled={!code.trim()} aria-disabled={state === 'busy'} style={{ width: '100%', background: code.trim() ? GOLD : CARD, border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 700, color: code.trim() ? 'var(--bg)' : 'var(--faint)', cursor: code.trim() ? 'pointer' : 'default', transition: 'background 0.2s' }}>
        {state === 'busy' ? 'Joining…' : 'Join'}
      </button>
    </form>
  )
}
