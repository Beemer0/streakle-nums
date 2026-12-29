import { useEffect, useRef, useState } from 'react'
import { fetchResults, parsePasted, matchFights } from './wiki'
import { METHOD_LABELS, isFinish } from './scoring'
import { fightLabel } from './format'
import { AdminCard, SmallButton } from './AdminControls'
import { BORDER, INK, MUTED, adminField } from './styles'

function proposalLabel(p, f) {
  if (!p.winner) return 'unclear — grade by hand'
  if (p.winner === 'draw') return 'Draw'
  if (p.winner === 'nc') return 'No contest'
  const method = p.method ? ` · ${METHOD_LABELS[p.method]}` : ''
  const round = p.end_round && isFinish(p.method) ? ` · R${p.end_round}` : ''
  return `${p.winner === 'a' ? f.fighter_a : f.fighter_b}${method}${round}`
}

// What a proposal records. Only a finish has a round to record, as when it is
// graded by hand; a draw or no contest has no method either.
function toResult({ winner, method, end_round }) {
  if (winner === 'draw' || winner === 'nc') return { winner, method: null, end_round: null }
  return { winner, method, end_round: isFinish(method) ? end_round : null }
}

function Proposal({ proposal: p, fight: f, onApply }) {
  const action = f.winner ? 'Re-apply' : 'Apply'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', fontSize: 12 }}>
      <span style={{ flex: 1, minWidth: 0, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {fightLabel(f)} →{' '}
        <b style={{ color: INK }}>{proposalLabel(p, f)}</b>
        {p.fuzzy && <span style={{ color: 'var(--warning-text)' }}> · name match is fuzzy — double-check</span>}
      </span>
      {p.winner && <SmallButton label={`${action}: ${fightLabel(f)}`} onClick={() => onApply(p)}>{action}</SmallButton>}
    </div>
  )
}

// Proposes results from the event's Wikipedia page (or its pasted table) for
// the admin to apply. Shown once a card has started. AdminPanel keys it by
// event, so each one starts with no proposals and an empty paste box.
export default function AssistedGrading({ event, fights, hasStarted, onUpdateFight, showFlash }) {
  const [proposals, setProposals] = useState([])
  const [isFetching, setIsFetching] = useState(false)
  const [isPasteOpen, setIsPasteOpen] = useState(false)
  const [pasted, setPasted] = useState('')
  // The page's flash outlives this card: a fetch that lands once the admin has
  // moved to another event has nothing to say there.
  const isShown = useRef(false)
  useEffect(() => {
    isShown.current = true
    return () => { isShown.current = false }
  }, [])

  if (!hasStarted || fights.length === 0) return null

  const propose = (rows, noMatch) => {
    const matched = matchFights(rows, fights)
    setProposals(matched)
    if (matched.length === 0) showFlash(noMatch)
  }

  const proposeFromWikipedia = async () => {
    if (isFetching) return
    setIsFetching(true)
    try {
      const rows = await fetchResults(event.wiki_slug)
      if (!isShown.current) return
      propose(rows, 'No fights matched the Wikipedia results')
    } catch (error) {
      console.error('Error reading Wikipedia:', error)
      if (!isShown.current) return
      showFlash('Wikipedia fetch failed — try the paste fallback')
      setIsPasteOpen(true)
    }
    setIsFetching(false)
  }

  const fightOf = (p) => fights.find(f => f.id === p.fight_id)
  const apply = (p) => {
    const f = fightOf(p)
    if (f && p.winner) onUpdateFight(f, toResult(p))
  }

  return (
    <AdminCard title="Assisted grading" style={{ marginTop: 4, marginBottom: 0 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {event.wiki_slug
          ? <SmallButton isPrimary onClick={proposeFromWikipedia}>{isFetching ? 'Fetching…' : `Propose from Wikipedia (${event.wiki_slug})`}</SmallButton>
          : <span style={{ fontSize: 12, color: MUTED }}>Set the event's Wikipedia slug to enable auto-proposals.</span>}
        <SmallButton isExpanded={isPasteOpen} onClick={() => setIsPasteOpen(open => !open)}>{isPasteOpen ? 'Hide paste box' : 'Paste the results table'}</SmallButton>
      </div>
      {isPasteOpen && (
        <div style={{ marginTop: 8 }}>
          <textarea
            value={pasted} onChange={e => setPasted(e.target.value)}
            aria-label="Pasted results table"
            placeholder={'Copy the Results table off the Wikipedia event page and paste it here (one bout per line).'}
            rows={5}
            className="oc-field"
            style={{ ...adminField, fontSize: 12, resize: 'vertical' }}
          />
          <SmallButton isPrimary onClick={() => propose(parsePasted(pasted), 'Nothing parseable in the pasted text')}>Parse pasted table</SmallButton>
        </div>
      )}
      {proposals.length > 0 && (
        <div style={{ marginTop: 10, borderTop: `1px solid ${BORDER}`, paddingTop: 8 }}>
          {proposals.map(p => fightOf(p) && <Proposal key={p.fight_id} proposal={p} fight={fightOf(p)} onApply={apply} />)}
          <div style={{ marginTop: 6 }}>
            <SmallButton isPrimary onClick={() => proposals.forEach(apply)}>Apply all</SmallButton>
          </div>
        </div>
      )}
    </AdminCard>
  )
}
