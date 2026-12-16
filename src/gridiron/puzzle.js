// Gridiron's daily grid and answer rules. Pure ESM: Gridiron.jsx and
// scripts/check-faceoff.mjs both import it.
import {
  GRID_CUTOVER, generateGrid, canFillBoard, scheduleWithoutRepeats, answerEras, answerTimeline,
} from '../grid/engine.js'
import { AWARDS, NFL_LOGO, PLAYERS as SHIPPED } from './data.js'
import { BATCHES } from './corrections.js'

// A team header is the franchise: its relocated predecessors count for it.
export const FRANCHISES = { LV: ['OAK'], LAC: ['SD'], LAR: ['STL'] }

// Criteria pool = the 32 current teams (the relocated codes OAK/SD/STL are
// left out so e.g. OAK and LV never both appear) + the awards.
export const HEADER_POOL = [
  ...Object.keys(NFL_LOGO).filter(t => !['OAK', 'SD', 'STL'].includes(t)),
  ...Object.keys(AWARDS),
]
const AWARD_KEYS = new Set(Object.keys(AWARDS))
export const FALLBACK_PUZZLE = { rows: ['NE', 'DAL', 'NFL_MVP'], cols: ['SB_CHAMP', 'GB', 'PRO_BOWL'] }

// Team pairs no well-known player has played for both of (every answer is
// fame 48 or under), so their cell is obscure-only. Only pairs with 2+
// answers need listing: pass 0 never deals a one-answer cell, and no board
// from 2025 through 2030 falls through to pass 1. Boards from a pair's `from`
// date on never put one team in a row and the other in a column; earlier
// boards keep theirs. Like a correction batch, a new pair needs a `from` no
// time zone has reached when it ships (2+ days after the push), and a shipped
// pair is never removed or re-dated: that rewrites dealt boards.
export const UNDEALT_PAIRS = [
  { teams: ['CHI', 'CLE'], from: '2026-12-19' },
  { teams: ['DAL', 'KC'], from: '2026-12-19' },
  // Best answers: Jacoby Brissett and Brian Griese (both 48).
  { teams: ['ARI', 'CLE'], from: '2026-12-23' },
  { teams: ['CHI', 'TB'], from: '2026-12-23' },
]
for (const { teams, from } of UNDEALT_PAIRS) {
  if (teams.length !== 2 || teams.some(t => !HEADER_POOL.includes(t) || AWARD_KEYS.has(t)) || !(from >= GRID_CUTOVER)) {
    throw new Error(`UNDEALT_PAIRS: ${teams} from ${from} needs two teams in HEADER_POOL and a date from GRID_CUTOVER on`)
  }
}
const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)
// The pairs a date's board may not deal, as pair keys.
const undealtOn = (dateStr) =>
  new Set(UNDEALT_PAIRS.filter(p => dateStr >= p.from).map(p => pairKey(...p.teams)))

export const isValid = (player, criteria) => player.t.includes(criteria) || player.a.includes(criteria)

// The answers over time: shipped, then each verified correction batch from its
// date, with relocated predecessors folded into their franchise.
const TIMELINE = answerTimeline(answerEras(SHIPPED, BATCHES, FRANCHISES), isValid)
// The answers the page searches and checks against: every correction so far.
export const PLAYERS = TIMELINE.latest
// The answer check for a date's board (lenient on boards dealt from older data).
export const fitsOn = (dateStr) => TIMELINE.eraOf(dateStr).fits

// Every cell has answers and the whole board has a 9-distinct-player solution
// and no stopped team pair; pass 0 also wants 1–3 award headers and no cell
// with fewer than 2 answers. Impossible award pairs (DPOY×OROY,
// rushing×passing title) self-reject.
function generate(dateStr, banned) {
  const cellPlayers = TIMELINE.eraOf(dateStr).cells
  const undealt = undealtOn(dateStr)
  return generateGrid({
    dateStr,
    headerPool: HEADER_POOL,
    attempts: 800,
    fallback: FALLBACK_PUZZLE,
    banned,
    accept(rows, cols, pass) {
      if (undealt.size && rows.some(r => cols.some(c => undealt.has(pairKey(r, c))))) return false
      if (pass === 0) {
        const awards = [...rows, ...cols].filter(h => AWARD_KEYS.has(h)).length
        if (awards < 1 || awards > 3) return false
        if (rows.some(r => cols.some(c => cellPlayers(r, c).length < 2))) return false
      }
      const cells = rows.flatMap(r => cols.map(c => cellPlayers(r, c)))
      return cells.every(c => c.length > 0) && canFillBoard(cells)
    },
  })
}

export const getDailyPuzzle = scheduleWithoutRepeats(generate)
