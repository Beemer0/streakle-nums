import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { addDays } from '../dateMath.js'
import {
  SIZE, ACTIVE, FIXED_BUDGET, NUMS_CUTOVER, SPARE_SWAPS,
  computeClues, generatePuzzle, isActive, isSolved, minSwaps, minSwapsBetween, mulberry32, sameTiles, swapTiles,
} from './engine.js'
import { exactMinSwaps } from './exactPar.js'

// The Archive's first day (LAUNCH_DATE in Archive.jsx) and the last day pinned.
const LAUNCH_DATE = '2026-05-16'
const LAST_DAY = '2030-12-31'
const LAST_FIXED_DAY = '2027-01-10' // the last day every board has 20 swaps

const daysFrom = (from, to) => {
  const days = []
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d)
  return days
}
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const boards = (days) => days.map(d => {
  const { solution, clues, start } = generatePuzzle(d)
  return [d, solution, clues, start]
})
const tilesOf = (board) => ACTIVE.map(([r, c]) => board[r][c])

// Fewest swaps by trying them all, breadth first. `lockGreens` allows only
// what the page does: no tile already in its place may move.
function bruteForceSwaps(from, to, lockGreens) {
  const target = to.join('')
  let frontier = [from.join('')]
  const seen = new Set(frontier)
  for (let depth = 0; frontier.length; depth++) {
    if (frontier.includes(target)) return depth
    const next = []
    for (const s of frontier) {
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
        if (s[i] === s[j] || (lockGreens && (s[i] === target[i] || s[j] === target[j]))) continue
        const t = s.split('');
        [t[i], t[j]] = [t[j], t[i]]
        const key = t.join('')
        if (!seen.has(key)) { seen.add(key); next.push(key) }
      }
    }
    frontier = next
  }
  return -1
}

// The boards below were computed with the page's own generator as shipped
// (Nums.jsx at 160326a), before it moved here: every board from launch through
// 2030 came out identical. Never update a pin for a day any time zone has reached.
describe('served boards', () => {
  it('every board under the fixed budget is as dealt', () => {
    const days = daysFrom(LAUNCH_DATE, LAST_FIXED_DAY)
    expect(days).toHaveLength(240)
    expect(digest(boards(days))).toBe('96e8f451d38c6a8832524a1467fe7c93d1b7e4ceb1ee5f202c2907c2bb5193f2')
  })

  it('no board changes at the cutover either, through 2030', () => {
    const days = daysFrom(NUMS_CUTOVER, LAST_DAY)
    expect(days).toHaveLength(1451)
    expect(digest(boards(days))).toBe('f23820889e65c8c055d64c729b2adfb8d1715463c8a5fe81aea3de734bd720a4')
  })

  it('readable pin: the first day of the new budget', () => {
    const { solution, clues, start, budget } = generatePuzzle('2027-01-11')
    expect(solution.map(row => row.join(''))).toEqual(['5413267', '7635412', '4372156', '2157634', '6524371', '1746523', '3261745'])
    expect(start.map(row => row.join(''))).toEqual(['7717263', '2635215', '1143465', '6167233', '1534225', '4746523', '1464775'])
    expect(Object.fromEntries(Object.entries(clues).map(([cell, { sum }]) => [cell, sum]))).toEqual({
      '1,1': 17, '1,3': 12, '1,5': 17, '3,1': 15, '3,3': 17, '3,5': 22, '5,1': 12, '5,3': 14, '5,5': 19,
    })
    expect(minSwaps(start, solution)).toBe(17)
    expect(budget).toBe(22)
  })
})

describe('a board', () => {
  it('has 40 tiles and nine clue circles', () => {
    expect(ACTIVE).toHaveLength(40)
    expect(isActive(0, 0) && isActive(0, 1) && isActive(1, 0)).toBe(true)
    expect(isActive(1, 1)).toBe(false)
    expect(Object.keys(generatePuzzle(NUMS_CUTOVER).clues)).toHaveLength(9)
  })

  it('sums the four tiles around each clue circle', () => {
    const board = Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => r * 10 + c))
    expect(computeClues(board)['3,5']).toEqual({ sum: 25 + 45 + 34 + 36 })
  })
})

describe('swap budget', () => {
  it('stays 20 through the last day before the cutover', () => {
    expect([FIXED_BUDGET, NUMS_CUTOVER, SPARE_SWAPS]).toEqual([20, '2027-01-11', 5])
    expect(new Set(daysFrom(LAUNCH_DATE, LAST_FIXED_DAY).map(d => generatePuzzle(d).budget))).toEqual(new Set([20]))
  })

  it('is PAR + 5 from the cutover, pinned through 2030', () => {
    const budgets = daysFrom(NUMS_CUTOVER, LAST_DAY).map(d => [d, generatePuzzle(d).budget])
    expect(digest(budgets)).toBe('39f857609c3dac2461b18386279862675c208a3af38bce4b7758ef1c53fff7aa')
    // Every seventh board here; check-nums.mjs does them all.
    for (const [d, budget] of budgets.filter((_, i) => i % 7 === 0)) {
      const { start, solution } = generatePuzzle(d)
      expect(exactMinSwaps(tilesOf(start), tilesOf(solution)) + 5, d).toBe(budget)
    }
  })
})

describe('PAR', () => {
  it('handles pairs, longer cycles and repeated numbers', () => {
    expect(minSwapsBetween([1, 2], [1, 2])).toBe(0)
    expect(minSwapsBetween([1, 2], [2, 1])).toBe(1)
    expect(minSwapsBetween([1, 2, 3], [2, 3, 1])).toBe(2)
    // One way round, a 4-cycle of cells; repeats let two swaps do it.
    expect(minSwapsBetween([1, 2, 1, 2], [2, 1, 2, 1])).toBe(2)
    // Three 3-cycles (1→2→4, 2→3→5, 3→1→6) round a fourth, 1→2→3: taking that
    // one first leaves a single 6-cycle, a swap worse.
    expect(minSwapsBetween([1, 2, 3, 2, 4, 3, 5, 1, 6], [2, 3, 1, 4, 1, 5, 2, 6, 3])).toBe(6)
  })

  it('matches brute force on small cases, and never needs to move a green tile', () => {
    const rng = mulberry32(7)
    for (let t = 0; t < 400; t++) {
      const length = 4 + Math.floor(rng() * 5)  // 4–8 tiles
      const kinds = 2 + Math.floor(rng() * 6)   // 2–7 different numbers
      const to = Array.from({ length }, () => 1 + Math.floor(rng() * kinds))
      const from = [...to]
      for (let i = length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [from[i], from[j]] = [from[j], from[i]]
      }
      const least = bruteForceSwaps(from, to, false)
      expect(minSwapsBetween(from, to)).toBe(least)
      expect(bruteForceSwaps(from, to, true)).toBe(least)
      expect(exactMinSwaps(from, to)).toBe(least)
    }
  })

  // Boards have too many tiles to brute-force, so play them: a game of PAR
  // swaps shows PAR is enough, and exactMinSwaps (above) that nothing less is.
  it('is reachable on real boards by moving only misplaced tiles', () => {
    for (let d = LAUNCH_DATE; d <= LAST_DAY; d = addDays(d, 41)) {
      const { start, solution } = generatePuzzle(d)
      const par = minSwaps(start, solution)
      let board = start
      for (let left = par; left > 0; left--) {
        const loose = ACTIVE.filter(([r, c]) => board[r][c] !== solution[r][c])
        const moves = loose.flatMap((a, i) => loose.slice(i + 1).map(b => [a, b]))
        const [a, b] = moves.find(([a, b]) => minSwaps(swapTiles(board, a, b), solution) === left - 1)
        board = swapTiles(board, a, b)
      }
      expect(isSolved(board, solution)).toBe(true)
    }
  })
})

describe('play helpers', () => {
  const { start, solution } = generatePuzzle(NUMS_CUTOVER)

  it('swaps two tiles on a new board and leaves the original alone', () => {
    const before = JSON.stringify(start)
    const board = swapTiles(start, [0, 0], [6, 6])
    expect([board[0][0], board[6][6]]).toEqual([start[6][6], start[0][0]])
    expect(tilesOf(board).filter((n, i) => n !== tilesOf(start)[i])).toHaveLength(2)
    expect(JSON.stringify(start)).toBe(before)
  })

  it('is solved only at the solution, whatever the clue circles hide', () => {
    expect(isSolved(solution, solution)).toBe(true)
    expect(isSolved(start, solution)).toBe(false)
    const hidden = solution.map((row, r) => row.map((n, c) => (isActive(r, c) ? n : 0)))
    expect(isSolved(hidden, solution)).toBe(true)
  })

  it('accepts only a rearrangement of the same tiles', () => {
    expect(sameTiles(solution, start)).toBe(true)
    expect(sameTiles(swapTiles(start, [0, 0], [2, 3]), start)).toBe(true)
    expect(sameTiles(swapTiles(start, [0, 0], [1, 1]), start)).toBe(false) // a clue circle's number moved
    for (const bad of [null, 'board', start.slice(1), start.map(row => row.slice(1)), start.map(row => row.map(String))]) {
      expect(sameTiles(bad, start)).toBe(false)
    }
  })
})
