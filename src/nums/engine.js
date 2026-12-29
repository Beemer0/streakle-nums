// Nums — the pure engine behind /nums. No React, no DOM, no Date, no
// Math.random: every board is a deterministic function of the date string, so
// all players get the same puzzle. Imported unchanged by Nums.jsx, its tests,
// engine.test.js and scripts/check-nums.mjs.
//
// The board is a 7×7 array of rows. Rows 0/2/4/6 and columns 0/2/4/6 are full
// and hold 1–7 once each in the solution; the nine odd/odd cells are the clue
// circles, whose own numbers are never shown and never move.
//
// ANY change to the PRNG, the seed, the solution, the clues or the scramble
// rewrites every historical board (engine.test.js pins them all).

export const SIZE = 7

// The swaps a board comes with. Until the cutover every board had the same
// 20, which is fewer than some of them need however well they are played.
// From it a board gets its PAR (the fewest swaps that solve it) plus
// SPARE_SWAPS, so a perfect game leaves SPARE_SWAPS stars. Dates before the
// cutover keep FIXED_BUDGET for ever, Archive replays included.
export const FIXED_BUDGET = 20
export const NUMS_CUTOVER = '2027-01-11'
export const SPARE_SWAPS = 5

const SCRAMBLE_SWAPS = 30

export const isActive = (r, c) => r % 2 === 0 || c % 2 === 0

// The 40 number tiles as [row, column], in reading order.
export const ACTIVE = Array.from({ length: SIZE * SIZE }, (_, i) => [Math.floor(i / SIZE), i % SIZE])
  .filter(([r, c]) => isActive(r, c))

export function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function dateSeed(dateStr) {
  return parseInt(dateStr.replace(/-/g, ''))
}

function shuffled(arr, rng) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// A cyclic 7×7 Latin square with its rows and columns shuffled.
function makeSolution(rng) {
  const latin = Array.from({ length: SIZE }, (_, r) =>
    Array.from({ length: SIZE }, (_, c) => (r * 2 + c) % SIZE + 1))
  const rows = shuffled([0, 1, 2, 3, 4, 5, 6], rng)
  const cols = shuffled([0, 1, 2, 3, 4, 5, 6], rng)
  return rows.map(r => cols.map(c => latin[r][c]))
}

// Each clue circle's sum of the four tiles around it, keyed "row,column".
export function computeClues(solution) {
  const clues = {}
  for (let r = 1; r < SIZE; r += 2) for (let c = 1; c < SIZE; c += 2) {
    clues[`${r},${c}`] = { sum: solution[r - 1][c] + solution[r + 1][c] + solution[r][c - 1] + solution[r][c + 1] }
  }
  return clues
}

export function swapTiles(board, [r1, c1], [r2, c2]) {
  const next = board.map(row => [...row])
  next[r1][c1] = board[r2][c2]
  next[r2][c2] = board[r1][c1]
  return next
}

function scramble(solution, rng) {
  let board = solution
  for (let done = 0; done < SCRAMBLE_SWAPS;) {
    const i = Math.floor(rng() * ACTIVE.length), j = Math.floor(rng() * ACTIVE.length)
    if (i === j) continue
    board = swapTiles(board, ACTIVE[i], ACTIVE[j])
    done++
  }
  return board
}

// The most cycles a set of misplaced tiles can be split into. `edges` counts
// the tiles that show a and belong where b is needed, at a * SIZE + b (both
// from 0). As many tiles show each number as need it, so whatever is left
// after removing a cycle always splits into cycles too.
//
// Exact: two numbers that want each other's cells can always be paired off
// first (if they sat in two longer cycles, joining what is left of those
// makes one cycle, so the count holds). For the rest, some cycle leaves the
// lowest number, so trying every simple cycle through it is complete; the
// answer is memoised on the tiles left.
function mostCycles(edges) {
  const left = [...edges]
  let pairs = 0
  for (let a = 0; a < SIZE; a++) for (let b = a + 1; b < SIZE; b++) {
    const both = Math.min(left[a * SIZE + b], left[b * SIZE + a])
    left[a * SIZE + b] -= both
    left[b * SIZE + a] -= both
    pairs += both
  }

  const memo = new Map()
  const split = (tiles) => {
    if (tiles === 0) return 0
    const key = left.join()
    if (memo.has(key)) return memo.get(key)
    const start = Math.floor(left.findIndex(n => n > 0) / SIZE)
    const cap = Math.floor(tiles / 3) // no pairs are left, so 3 or more each
    let best = 0
    const walk = (from, length, visited) => {
      for (let to = 0; to < SIZE && best < cap; to++) {
        const edge = from * SIZE + to
        if (left[edge] === 0 || visited.includes(to)) continue
        left[edge]--
        if (to === start) best = Math.max(best, 1 + split(tiles - length))
        else walk(to, length + 1, [...visited, to])
        left[edge]++
      }
    }
    walk(start, 1, [])
    memo.set(key, best)
    return best
  }
  return pairs + split(left.reduce((sum, n) => sum + n, 0))
}

// The fewest swaps that turn one list of numbers (1–7) into another holding
// the same ones. Tiles round a cycle of k (each belonging where the next one
// is) take k − 1 swaps, and a swap can never open more than one new cycle, so
// the answer is the misplaced tiles less the most cycles they split into.
// Those k − 1 swaps each put a tile in place and move only misplaced ones, so
// a green (locked) tile never has to move.
export function minSwapsBetween(from, to) {
  const edges = Array(SIZE * SIZE).fill(0)
  let misplaced = 0
  from.forEach((n, i) => {
    if (n === to[i]) return
    edges[(n - 1) * SIZE + to[i] - 1]++
    misplaced++
  })
  return misplaced - mostCycles(edges)
}

const tilesOf = board => ACTIVE.map(([r, c]) => board[r][c])

// A board's PAR when `board` is its opening scramble.
export const minSwaps = (board, solution) => minSwapsBetween(tilesOf(board), tilesOf(solution))

export const isSolved = (board, solution) => ACTIVE.every(([r, c]) => board[r][c] === solution[r][c])

function swapBudget(dateStr, start, solution) {
  return dateStr < NUMS_CUTOVER ? FIXED_BUDGET : minSwaps(start, solution) + SPARE_SWAPS
}

export function generatePuzzle(dateStr) {
  const rng = mulberry32(dateSeed(dateStr))
  const solution = makeSolution(rng)
  const start = scramble(solution, rng)
  return { solution, clues: computeClues(solution), start, budget: swapBudget(dateStr, start, solution) }
}

// Whether `board` could be reached from `start`: the same 7×7 shape, the same
// numbers under the clue circles, and the same tiles in any order. (`board`
// comes from storage, so it may be anything.)
export function sameTiles(board, start) {
  const isGrid = Array.isArray(board) && board.length === SIZE &&
    board.every(row => Array.isArray(row) && row.length === SIZE && row.every(Number.isInteger))
  if (!isGrid) return false
  if (board.some((row, r) => row.some((n, c) => !isActive(r, c) && n !== start[r][c]))) return false
  const tally = b => tilesOf(b).sort((x, y) => x - y).join()
  return tally(board) === tally(start)
}
