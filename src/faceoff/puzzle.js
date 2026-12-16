// Faceoff's daily grid and answer rules. Pure ESM: Faceoff.jsx and
// scripts/check-faceoff.mjs both import it.
import {
  generateGrid, canFillBoard, scheduleWithoutRepeats, answerEras, answerTimeline, stoppedPairs,
} from '../grid/engine.js'
import { AWARDS, NHL_LOGO, PLAYERS as SHIPPED } from './data.js'
import { BATCHES } from './corrections.js'

// A team header is the franchise: its relocated predecessors count for it.
export const FRANCHISES = { ARI: ['PHX', 'ARZ', 'WIN'], COL: ['QUE'], CAR: ['HFD'], WPG: ['ATL'] }

// Criteria pool = the modern teams (which have logos) + the awards.
export const HEADER_POOL = [...Object.keys(NHL_LOGO), ...Object.keys(AWARDS)]
const AWARD_KEYS = new Set(Object.keys(AWARDS))
export const FALLBACK_PUZZLE = { rows: ['PIT', 'BOS', 'SC_CHAMP'], cols: ['WSH', 'HART', 'ALL_STAR'] }

// Team pairs Faceoff stops dealing; the rules are at stoppedPairs in
// ../grid/engine.js.
export const UNDEALT_PAIRS = [
  // Best answers: David Clarkson (46) and Tanner Pearson (50).
  { teams: ['CBJ', 'NJD'], from: '2026-12-23' },
  { teams: ['VAN', 'VGK'], from: '2026-12-23' },
]
const dealsStoppedPairOn = stoppedPairs(UNDEALT_PAIRS, Object.keys(NHL_LOGO))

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
// with fewer than 2 answers. Impossible award pairs (e.g. NORRIS×VEZINA)
// self-reject via empty cells.
function generate(dateStr, banned) {
  const cellPlayers = TIMELINE.eraOf(dateStr).cells
  const dealsStoppedPair = dealsStoppedPairOn(dateStr)
  return generateGrid({
    dateStr,
    headerPool: HEADER_POOL,
    attempts: 800,
    fallback: FALLBACK_PUZZLE,
    banned,
    accept(rows, cols, pass) {
      if (dealsStoppedPair(rows, cols)) return false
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
