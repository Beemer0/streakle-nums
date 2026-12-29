// A second, differently built solver for a board's PAR, so engine.test.js and
// scripts/check-nums.mjs never have to trust the engine's own. The page
// doesn't import it.
//
// Where the engine splits the misplaced tiles into cycles, this one removes
// the numbers one at a time. Every tile showing a number is joined to a tile
// that needs it, in every possible way: a tile u → v followed by v → w leaves
// u → w, and one that comes back to its own number (u = w) has closed a
// cycle. Trying every way of joining at every number reaches every split.

const NUMBERS = 7

export function exactMinSwaps(from, to) {
  const wants = Array.from({ length: NUMBERS }, () => Array(NUMBERS).fill(0))
  from.forEach((n, i) => { if (n !== to[i]) wants[n - 1][to[i] - 1]++ })
  const misplaced = from.filter((n, i) => n !== to[i]).length
  return misplaced - mostClosed(wants, new Map())
}

// wants[a][b] = how many tiles show a and belong where b is needed.
function mostClosed(wants, memo) {
  const key = wants.join('|')
  if (memo.has(key)) return memo.get(key)
  const counts = wants.map(row => row.reduce((sum, n) => sum + n, 0))
  const present = counts.flatMap((n, v) => (n > 0 ? [v] : []))
  if (!present.length) return 0
  // The rarest number first: it has the fewest ways of joining.
  const v = present.reduce((a, b) => (counts[b] < counts[a] ? b : a))
  const rest = wants.map((row, a) => row.map((n, b) => (a === v || b === v ? 0 : n)))
  const best = Math.max(...joins(wants.map(row => row[v]), wants[v], rest, 0)
    .map(({ left, closed }) => closed + mostClosed(left, memo)))
  memo.set(key, best)
  return best
}

// Every way of joining the tiles that need a number (`ins`, by the number
// they show) to the tiles that show it (`outs`, by the number they need).
function joins(ins, outs, left, closed) {
  const u = ins.findIndex(n => n > 0)
  if (u < 0) return [{ left, closed }]
  const oneFewer = (list, k) => list.map((n, i) => (i === k ? n - 1 : n))
  const ways = outs.flatMap((n, w) => {
    if (n === 0) return []
    const next = u === w ? left : left.map((row, a) => (a === u ? row.map((x, b) => (b === w ? x + 1 : x)) : row))
    return joins(oneFewer(ins, u), oneFewer(outs, w), next, closed + (u === w ? 1 : 0))
  })
  // The same result is often reached in several orders.
  return [...new Map(ways.map(way => [`${way.left.join('|')}#${way.closed}`, way])).values()]
}
