// The 3x3 board all three grid games play: `cells` maps "row-col" to
// { player, score } for each filled cell, and each guess, right or wrong,
// costs one of the nine.
export const MAX_GUESSES = 9
const SIZE = 3
const CELL_COUNT = SIZE * SIZE

export const cellKey = (row, col) => `${row}-${col}`

/** Everything else on the board follows from the filled cells and the guesses left. */
export function boardOf(cells, guessesLeft) {
  const filled = Object.values(cells)
  const won = filled.length === CELL_COUNT
  return {
    cells, guessesLeft, won,
    gameOver: !won && guessesLeft === 0,
    totalScore: filled.reduce((sum, cell) => sum + cell.score, 0),
  }
}

export const EMPTY_BOARD = boardOf({}, MAX_GUESSES)

/** The first empty cell after `key` in reading order (wrapping round), or null. */
export function nextEmpty(key, cells) {
  const start = Number(key[0]) * SIZE + Number(key[2])
  for (let step = 1; step < CELL_COUNT; step++) {
    const i = (start + step) % CELL_COUNT
    const next = cellKey(Math.floor(i / SIZE), i % SIZE)
    if (!cells[next]) return next
  }
  return null
}

/** Whether an answer is on the board already: each one is used once. */
export const isPlaced = (cells, name) => Object.values(cells).some(cell => cell.player.n === name)
