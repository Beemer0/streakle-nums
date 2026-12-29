import AwardIcon from './AwardIcon'
import GridGame from './grid/GridGame'
import { defineGridGame } from './grid/defineGridGame'
import { PROMOTIONS, WEIGHT_CLASSES, ACHIEVEMENTS } from './knockout/data'
import { FIGHTERS, getDailyPuzzle, fitsOn } from './knockout/puzzle'
import { AKA } from './knockout/aka'

const BADGE = {
  UFC:"UFC", PRIDE:"PRIDE", BELLATOR:"BEL", ONE:"ONE", STRIKEFORCE:"SF", WEC:"WEC",
  HW:"HW", LHW:"LHW", MW:"MW", WW:"WW", LW:"LW", FW:"FW",
  BW:"BW", FLY:"FLY", WBW:"W-BW", WFW:"W-FW", WSW:"W-SW", WFly:"W-FLY",
}
const LABEL = { ...PROMOTIONS, ...WEIGHT_CLASSES, ...ACHIEVEMENTS }

// Each kind of criteria has its own colour, which the legend names.
const PROMOTION = { color: 'var(--gold)', bg: 'rgba(var(--gold-rgb),0.12)', border: 'rgba(var(--gold-rgb),0.25)' }
const DIVISION = { color: 'var(--info-text)', bg: 'rgba(var(--info-text-rgb),0.12)', border: 'rgba(var(--info-text-rgb),0.25)' }
const ACHIEVEMENT_COLOR = 'var(--success-text)'

const colorOf = (key) => {
  if (key in ACHIEVEMENTS) return ACHIEVEMENT_COLOR
  return (key in PROMOTIONS ? PROMOTION : DIVISION).color
}

function Legend() {
  return (
    <div style={{ display: 'flex', gap: 12, marginBottom: 10, fontSize: 11, fontWeight: 600 }}>
      <span style={{ color: PROMOTION.color }}>■ Promotion</span>
      <span style={{ color: DIVISION.color }}>■ Division</span>
      <span style={{ color: ACHIEVEMENT_COLOR }}>■ Achievement</span>
    </div>
  )
}

function Badge({ header }) {
  const { color, bg, border } = header in PROMOTIONS ? PROMOTION : DIVISION
  return (
    <div aria-hidden="true" style={{ background: bg, border: `1px solid ${border}`, borderRadius: 4, padding: '2px 6px', fontSize: 9, fontWeight: 800, color, letterSpacing: 0.5 }}>{BADGE[header]}</div>
  )
}

function WeightClasses({ fighter }) {
  return (
    <span style={{ color: 'var(--text-2)', fontSize: 11, marginLeft: 8 }}>
      {fighter.w.map(w => WEIGHT_CLASSES[w] || w).join(' / ')}
    </span>
  )
}

// Knockout's submit button. It keeps its place without a pick, or Cancel would
// grow into it, under the second tap of a double tap.
function ConfirmButton({ ref, pick, onSubmit }) {
  const paint = (e, colour) => { if (pick) e.currentTarget.style.background = colour }
  return (
    <button ref={ref} type="button" onClick={onSubmit} disabled={!pick} style={{
      flex: 2, background: pick ? 'var(--gold)' : 'var(--surface)', border: 'none',
      borderRadius: 8, color: pick ? 'var(--bg)' : 'var(--faint)', fontSize: 14, fontWeight: 700,
      padding: '11px', cursor: pick ? 'pointer' : 'default', transition: 'background 0.15s, color 0.15s',
    }}
      onMouseOver={e => paint(e, 'var(--gold-hover)')}
      onMouseOut={e => paint(e, 'var(--gold)')}
    >
      {pick ? `Confirm: ${pick.n}` : 'Select a fighter first'}
    </button>
  )
}

const KNOCKOUT = defineGridGame({
  key: 'knockout',
  classPrefix: 'ko',
  smallNamesUpTo: 480, // "Nurmagomedov" is 86px at 11px, too wide for an 88px phone cell
  emoji: '🥊',
  league: 'MMA',
  noun: 'fighter',
  answers: [...FIGHTERS].sort((a, b) => b.f - a.f), // a search lists the most famous first
  aka: AKA,
  getDailyPuzzle,
  fitsOn,
  scoreOf: (fighter) => Math.max(5, Math.min(100, Math.round(115 - fighter.f))),
  minQuery: 1,
  labelOf: (key) => LABEL[key],
  colorOf,
  renderArt: (key) => (key in ACHIEVEMENTS ? <AwardIcon name={key} size={32} /> : <Badge header={key} />),
  renderHint: (fighter) => <WeightClasses fighter={fighter} />,
  Legend,
  SubmitButton: ConfirmButton,
  confetti: {
    colors: ['var(--gold)', 'var(--ink)', 'var(--success-text)', 'var(--danger-text)', 'var(--info-text)'],
    left: [0, 100], size: [6, 16], maxDelay: 400,
  },
  result: { won: '🥊 Flawless Victory!', lost: 'Game Over', score: 'Final score' },
  howTo: (cellMax) => (
    <>
      Fill the 3×3 grid with MMA fighters. Each answer must satisfy <b>both</b> the row and column criteria.<br/><br/>
      Criteria can be a <b>promotion</b> (fighter competed there), a <b>weight class</b> (fighter competed at that weight), or an <b>achievement</b>.<br/><br/>
      Each fighter can only be used <b>once</b>. You have <b>9 guesses</b> — one per cell.<br/><br/>
      🏆 Rarer answers score higher: up to {cellMax} points a cell.
    </>
  ),
})

export default function KnockoutGame() {
  return <GridGame game={KNOCKOUT} />
}
