import { useState } from 'react'
import PageShell from '../PageShell'
import RulesModal from './RulesModal'
import { GOLD, CARD, BORDER, RED } from './styles'

const css = `
@keyframes slideUp{from{transform:translateY(12px);opacity:0}to{transform:translateY(0);opacity:1}}
@keyframes ocToastIn{from{transform:translate(-50%,12px);opacity:0}to{transform:translate(-50%,0);opacity:1}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
.oc-page{display:flex;flex-direction:column;align-items:center;outline:none}
.oc-fighters{display:flex;gap:8px}
.oc-fbtn{flex:1 1 0;min-width:0}
.oc-chips{display:flex;gap:6px;flex-wrap:wrap}
.oc-field:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
@media(max-width:520px){
  .oc-fbtn{font-size:13px !important;padding:10px 4px !important}
  .oc-chip{font-size:11px !important;padding:5px 10px !important}
}
`

// Every state shares the site's frame (top bar, title, footer) and names the
// pool — guests see its name too, so loading can. `contentRef` is where focus
// goes when the control that had it is taken away.
export default function PoolFrame({ flash, contentRef, children }) {
  const [showRules, setShowRules] = useState(false)
  return (
    <PageShell title="OCTAGON" subtitle="UFC Pick'em · by Streakle" width={560}>
      <style>{css}</style>
      <div ref={contentRef} tabIndex={-1} className="oc-page">
        <button type="button" onClick={() => setShowRules(true)} style={{ background: 'none', border: `1px solid ${BORDER}`, borderRadius: 6, color: GOLD, cursor: 'pointer', fontSize: 12, padding: '3px 12px', marginTop: 10 }}>
          📖 Rules
        </button>
        {/* The toast floats over the page's head: taps go through it. */}
        <div role="alert" aria-atomic="true">
          {flash && (
            <div key={flash.n} style={{ position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)', background: CARD, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '8px 20px', fontSize: 14, fontWeight: 600, color: RED, zIndex: 50, animation: 'ocToastIn 0.3s ease', whiteSpace: 'normal', width: 'max-content', maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box', textAlign: 'center', pointerEvents: 'none' }}>
              {flash.text}
            </div>
          )}
        </div>
        {children}
      </div>
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </PageShell>
  )
}
