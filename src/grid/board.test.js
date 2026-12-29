import { describe, it, expect } from 'vitest'
import { EMPTY_BOARD, MAX_GUESSES, boardOf, isPlaced, nextEmpty } from './board.js'

const filled = (...keys) => Object.fromEntries(keys.map((key, i) => [key, { player: { n: `Player ${i}` }, score: 10 + i }]))
const ALL = ['0-0', '0-1', '0-2', '1-0', '1-1', '1-2', '2-0', '2-1', '2-2']

describe('boardOf', () => {
  it('starts with nine guesses, no score and no outcome', () => {
    expect(EMPTY_BOARD).toEqual({ cells: {}, guessesLeft: MAX_GUESSES, won: false, gameOver: false, totalScore: 0 })
  })

  it('adds up the filled cells', () => {
    expect(boardOf(filled('0-0', '2-1'), 5)).toMatchObject({ totalScore: 21, won: false, gameOver: false })
  })

  it('is lost at no guesses left, unless the last guess filled the board', () => {
    expect(boardOf(filled(...ALL.slice(0, 8)), 0)).toMatchObject({ won: false, gameOver: true })
    expect(boardOf(filled(...ALL), 0)).toMatchObject({ won: true, gameOver: false })
  })
})

describe('nextEmpty', () => {
  it('goes on in reading order, past filled cells', () => {
    expect(nextEmpty('0-0', filled('0-0'))).toBe('0-1')
    expect(nextEmpty('0-2', filled('0-2', '1-0', '1-1'))).toBe('1-2')
  })

  it('wraps round to the start', () => {
    expect(nextEmpty('2-2', filled('2-2'))).toBe('0-0')
    expect(nextEmpty('1-1', filled(...ALL.filter(k => k !== '1-0')))).toBe('1-0')
  })

  it('is null on a full board', () => {
    expect(nextEmpty('2-2', filled(...ALL))).toBeNull()
  })
})

it('isPlaced finds an answer in any cell', () => {
  const cells = filled('1-1', '2-0')
  expect(isPlaced(cells, 'Player 1')).toBe(true)
  expect(isPlaced(cells, 'Player 2')).toBe(false)
})
