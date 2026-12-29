import PoolDialog from './PoolDialog'
import { POINTS } from './scoring'
import { GOLD, BORDER } from './styles'

const sectionTitle = { fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: GOLD, textTransform: 'uppercase', marginTop: 18, marginBottom: 6 }
const body = { fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.65, margin: 0 }
const scoringRows = [
  ['Correct winner', `${POINTS.winner} pts`],
  [`Method (KO/TKO · Sub · Decision)`, `+${POINTS.method}`],
  ['Round (finishes only)', `+${POINTS.round}`],
  ['Underdog winner', `+${POINTS.underdog}`],
  ['★ Lock of the Night', '×2'],
]

export default function RulesModal({ onClose }) {
  return (
    <PoolDialog title="POOL RULES" label="Pool rules" headGap={2} onClose={onClose}>
      <div style={sectionTitle}>How it works</div>
      <p style={body}>
        Every UFC PPV main card, pick the winner of each fight. Picking the
        winner is the whole game if you want it to be — methods, rounds and
        the Lock are extra credit for the brave.
      </p>

      <div style={sectionTitle}>Scoring</div>
      <div style={{ border: `1px solid ${BORDER}`, borderRadius: 8, overflow: 'hidden', marginTop: 2 }}>
        {scoringRows.map(([label, pts], i) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', fontSize: 13, background: i % 2 ? 'transparent' : 'var(--bg)' }}>
            <span style={{ color: 'var(--ink-2)' }}>{label}</span>
            <span style={{ color: GOLD, fontWeight: 800 }}>{pts}</span>
          </div>
        ))}
      </div>
      <p style={{ ...body, marginTop: 8 }}>
        The method bonus only pays if your winner was right. The round bonus
        pays when the fight ends in a finish in your round — decisions never
        pay it. The ★ Lock doubles one fight's whole haul; a wrong Lock just
        scores zero. Draws and no contests score nobody, and scratched fights
        are void.
      </p>

      <div style={sectionTitle}>Locking</div>
      <p style={body}>
        All picks lock when the main card starts — no picking the co-main
        after the opener. Until then, change anything. Everyone's picks stay
        hidden until the event starts; after that, tap any fight to see them.
      </p>

      <div style={sectionTitle}>The belt 🏆</div>
      <p style={body}>
        The first event's winner claims the pool belt. After every event, the
        champ <b>retains on a tie</b> (that's a title defense) — anyone who
        strictly outscores them takes the belt. Skip an event as champ and
        the event winner takes it. All-time points and a last-6-events form
        table run alongside.
      </p>
    </PoolDialog>
  )
}
