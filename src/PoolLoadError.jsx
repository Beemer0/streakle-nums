import { GOLD, CARD, BORDER, MUTED } from './theme'

// What a private pool shows when its data can't be read. A failed request must
// never pass for "you're not a member": that showed members the join form.
// `failures` counts the reads that failed: each one gets a fresh alert, so a
// retry that fails is announced too.
export default function PoolLoadError({ failures, onRetry, isRetrying }) {
  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: '36px 32px', maxWidth: 340, width: '90%', textAlign: 'center', marginTop: 48 }}>
      <div key={failures} role="alert">
        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>Couldn't load the pool</div>
        <div style={{ fontSize: 13, color: MUTED, marginBottom: 20, lineHeight: 1.6 }}>Check your connection, then try again.</div>
      </div>
      {/* Keeps its place (and focus) while the retry runs. */}
      <button type="button" onClick={onRetry} aria-disabled={isRetrying} style={{ width: '100%', background: GOLD, border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 700, color: 'var(--bg)', cursor: isRetrying ? 'default' : 'pointer' }}>
        {isRetrying ? 'Trying again…' : 'Try again'}
      </button>
    </div>
  )
}
