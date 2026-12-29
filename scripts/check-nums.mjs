// Replays the Nums generator over a date window: every day's solution must
// hold 1–7 once in each full row and column, its clues must be the sums of
// the tiles around them, its scramble must be the same tiles and not start
// solved, no board may appear twice from the cutover on, and the swap budget
// must be the date's own: 20 before NUMS_CUTOVER, the board's PAR plus 5 from
// it. PAR is worked out a second way (src/nums/exactPar.js), so the engine's
// own answer is never trusted. Imports the engine directly — nothing to keep
// in sync.
//
//   node scripts/check-nums.mjs                      # 2026-05-16, 1691 days (→ 2030-12-31)
//   node scripts/check-nums.mjs --from 2027-01-01 --days 30
//   node scripts/check-nums.mjs --dump 2027-01-11    # prints the board, its clues, PAR and budget
//   --no-timing: report the max time without failing on it (the deploy gate)
import {
  SIZE, ACTIVE, FIXED_BUDGET, NUMS_CUTOVER, SPARE_SWAPS, generatePuzzle, isActive, minSwaps,
} from '../src/nums/engine.js'
import { exactMinSwaps } from '../src/nums/exactPar.js'
import { addDays } from '../src/dateMath.js'
import { NO_TIMING, dateArg, daysArg, readArgs } from './cli.mjs'

const { values: args } = readArgs({
  from: { type: 'string', default: '2026-05-16' },
  days: { type: 'string', default: '1691' },
  dump: { type: 'string' },
  ...NO_TIMING,
})
const FROM = dateArg(args.from, '--from')
const DAYS = daysArg(args.days)
const DUMP = args.dump && dateArg(args.dump, '--dump')
const TIMING = !args['no-timing']
// Generating a board and working out its PAR takes 2–3 ms at worst in a fresh
// process on a desktop, so a phone ten times slower still shows it at once.
const MAX_MS = 25

const FULL_LINES = [0, 2, 4, 6]
const tilesOf = (board) => ACTIVE.map(([r, c]) => board[r][c])
const parOf = ({ start, solution }) => exactMinSwaps(tilesOf(start), tilesOf(solution))

if (DUMP) {
  const p = generatePuzzle(DUMP)
  const grid = (board) => board.map((row, r) => row.map((n, c) => (isActive(r, c) ? n : '·')).join(' '))
  const start = grid(p.start), solution = grid(p.solution)
  const clues = Object.entries(p.clues)
  console.log(`${DUMP} — PAR ${parOf(p)}, budget ${p.budget}\n\n start            solution         clues`)
  start.forEach((row, r) => {
    const sums = clues.filter(([cell]) => cell.startsWith(`${r},`)).map(([, { sum }]) => String(sum).padStart(2))
    console.log(` ${row}    ${solution[r]}    ${sums.join('  ')}`.trimEnd())
  })
  process.exit(0)
}

const isOneToSeven = (line) => [...line].sort((a, b) => a - b).join('') === '1234567'

// What is wrong with one day's board, checked from the rules alone.
function verify(date, { solution, clues, start, budget }, par) {
  const errs = []
  for (const k of FULL_LINES) {
    if (!isOneToSeven(solution[k])) errs.push(`row ${k + 1} of the solution isn't 1–7`)
    if (!isOneToSeven(solution.map(row => row[k]))) errs.push(`column ${k + 1} of the solution isn't 1–7`)
  }
  for (let r = 1; r < SIZE; r += 2) for (let c = 1; c < SIZE; c += 2) {
    const sum = solution[r - 1][c] + solution[r + 1][c] + solution[r][c - 1] + solution[r][c + 1]
    if (clues[`${r},${c}`]?.sum !== sum) errs.push(`the clue at ${r + 1},${c + 1} says ${clues[`${r},${c}`]?.sum}, not ${sum}`)
  }
  if (Object.keys(clues).length !== 9) errs.push(`${Object.keys(clues).length} clues`)
  if (tilesOf(start).sort().join('') !== tilesOf(solution).sort().join('')) errs.push("the scramble's tiles aren't the solution's")
  if (par === 0) errs.push('starts solved')
  if (minSwaps(start, solution) !== par) errs.push(`the engine's PAR is ${minSwaps(start, solution)}, not ${par}`)
  const expected = date < NUMS_CUTOVER ? FIXED_BUDGET : par + SPARE_SWAPS
  if (budget !== expected) errs.push(`budget ${budget}, not ${expected}`)
  if (date >= NUMS_CUTOVER && budget < par) errs.push(`budget ${budget} is below PAR ${par}`)
  return errs
}

const t0 = performance.now()
const seen = new Map()    // board → the first day that dealt it
const spread = new Map()  // PAR → days
const times = [], short = [], budgets = []
let bad = 0
for (let k = 0, date = FROM; k < DAYS; k++, date = addDays(date, 1)) {
  const a = performance.now()
  const p = generatePuzzle(date)
  minSwaps(p.start, p.solution) // days before the cutover don't need it, but time it all the same
  times.push(performance.now() - a)

  const par = parOf(p)
  const errs = verify(date, p, par)
  const board = JSON.stringify([p.solution, p.start])
  if (date >= NUMS_CUTOVER && seen.has(board)) errs.push(`the same board as ${seen.get(board)}`)
  if (!seen.has(board)) seen.set(board, date)
  if (errs.length) { bad++; console.log(`${date}: ${errs.join('; ')}`) }

  spread.set(par, (spread.get(par) ?? 0) + 1)
  if (date >= NUMS_CUTOVER) budgets.push(p.budget)
  else if (par > p.budget) short.push(date)
}
const elapsed = (performance.now() - t0) / 1000

const ms = [...times].sort((x, y) => x - y)
const mean = ms.reduce((x, y) => x + y, 0) / ms.length
const max = ms[ms.length - 1]
const slow = TIMING && max > MAX_MS

console.log(`${DAYS} days from ${FROM}  ${elapsed.toFixed(1)}s · ${mean.toFixed(2)}ms mean / ${ms[Math.floor(ms.length * 0.99)].toFixed(2)} p99 / ${max.toFixed(2)} max · first board ${times[0].toFixed(2)}`)
console.log(`PAR: ${[...spread].sort((x, y) => x[0] - y[0]).map(([par, n]) => `${par}:${n}`).join(' ')}`)
if (budgets.length) console.log(`budgets from ${NUMS_CUTOVER}: ${Math.min(...budgets)}–${Math.max(...budgets)}`)
if (short.length) console.log(`before the cutover, more than ${FIXED_BUDGET} swaps needed on ${short.length}: ${short.join(', ')} (known, left as dealt)`)
console.log(`\n${bad} bad days${slow ? `, max ${max.toFixed(0)}ms > ${MAX_MS}ms` : ''}`)
process.exit(bad > 0 || slow ? 1 : 0)
