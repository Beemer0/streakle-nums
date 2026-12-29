/** Faceoff and Gridiron's submit button: always there, off until a player is picked. */
export default function SubmitButton({ ref, pick, onSubmit }) {
  return (
    <button ref={ref} type="button" onClick={onSubmit} disabled={!pick} style={{
      flex: 2, background: pick ? 'var(--correct-deep)' : 'var(--surface)', border: 'none', borderRadius: 6,
      color: pick ? 'var(--ink)' : 'var(--faint)', cursor: pick ? 'pointer' : 'default',
      fontSize: 13, fontWeight: 700, padding: '8px', transition: 'background 0.2s',
    }}>
      {pick ? `Submit "${pick.n}"` : 'Select a player first'}
    </button>
  )
}
