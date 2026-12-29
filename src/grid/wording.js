import { cellKey } from './board.js'

// What a grid game says about a move: on the page, to screen readers and in
// the shared result.

const guessesText = (n) => `${n} ${n === 1 ? 'guess' : 'guesses'} remaining`

export function formatDate(date) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

const alreadyText = (names) => names.length === 1
  ? `${names[0]} is already on the board`
  : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are already on the board`

/**
 * Why a search lists nobody: either nobody matches, or only answers already on
 * the board do (they are never offered again).
 */
export function noMatchText(game, cells, query) {
  const placed = Object.values(cells).map(cell => cell.player.n).filter(name => game.search.matches(name, query))
  return placed.length ? alreadyText(placed) : `No ${game.noun} found`
}

export const refusedText = (name, guessesLeft) => `${alreadyText([name])}. ${guessesText(guessesLeft)}.`

/** A guess's result, spoken: `board` is the board after it, `score` null for a miss. */
export function guessText(name, score, board) {
  const verdict = score === null ? `Not a match: ${name}.` : `Correct: ${name}, +${score} points.`
  if (board.won) return `${verdict} Board complete! Final score ${board.totalScore}.`
  if (board.gameOver) return `${verdict} Out of guesses. Final score ${board.totalScore}.`
  return `${verdict} ${guessesText(board.guessesLeft)}.`
}

export function shareText(game, date, { cells, totalScore }) {
  const squares = [0, 1, 2].map(r => [0, 1, 2].map(c => (cells[cellKey(r, c)] ? '✅' : '⬜')).join('')).join('\n')
  return `${game.key.toUpperCase()} by Streakle ${game.emoji} — ${formatDate(date)}\nScore: ${totalScore} | ${Object.keys(cells).length}/9 cells\n${squares}\n\nPlay at: playstreakle.com/${game.key}`
}
