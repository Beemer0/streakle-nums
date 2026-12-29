import { describe, it, expect } from 'vitest'
import { boardOf } from './board.js'
import { defineGridGame } from './defineGridGame.js'
import { formatDate, guessText, noMatchText, refusedText, shareText } from './wording.js'

const ANSWERS = [{ n: 'Jordan Staal', f: 60 }, { n: 'Eric Staal', f: 75 }, { n: 'Marc Staal', f: 40 }, { n: 'Joe Sakic', f: 95 }]
const game = defineGridGame({ key: 'faceoff', emoji: '🏒', noun: 'player', answers: ANSWERS, aka: {}, scoreOf: a => 100 - a.f })
const cellsOf = (entries) => Object.fromEntries(Object.entries(entries).map(([key, i]) => [key, { player: ANSWERS[i], score: 100 - ANSWERS[i].f }]))

it('writes dates out in full', () => {
  expect(formatDate('2026-03-08')).toBe('March 8, 2026')
})

describe('noMatchText', () => {
  it('says nobody matches when nobody does', () => {
    expect(noMatchText(game, cellsOf({ '0-0': 3 }), 'staal')).toBe('No player found')
  })

  it('names one, two or three answers already on the board', () => {
    expect(noMatchText(game, cellsOf({ '0-0': 0 }), 'staal')).toBe('Jordan Staal is already on the board')
    expect(noMatchText(game, cellsOf({ '0-0': 0, '0-1': 1, '2-2': 3 }), 'staal'))
      .toBe('Jordan Staal and Eric Staal are already on the board')
    expect(noMatchText(game, cellsOf({ '0-0': 0, '0-1': 1, '1-0': 2 }), 'staal'))
      .toBe('Jordan Staal, Eric Staal and Marc Staal are already on the board')
  })
})

it('refuses a placed answer without spending a guess', () => {
  expect(refusedText('Joe Sakic', 1)).toBe('Joe Sakic is already on the board. 1 guess remaining.')
})

it('speaks a guess with what it leaves', () => {
  const cells = cellsOf({ '0-0': 3 })
  expect(guessText('Joe Sakic', 5, boardOf(cells, 8))).toBe('Correct: Joe Sakic, +5 points. 8 guesses remaining.')
  expect(guessText('Eric Staal', null, boardOf(cells, 1))).toBe('Not a match: Eric Staal. 1 guess remaining.')
  expect(guessText('Eric Staal', null, boardOf(cells, 0))).toBe('Not a match: Eric Staal. Out of guesses. Final score 5.')
})

it('shares the filled cells as a grid', () => {
  expect(shareText(game, '2026-12-28', boardOf(cellsOf({ '0-0': 3, '1-2': 1 }), 0))).toBe(
    'FACEOFF by Streakle 🏒 — December 28, 2026\nScore: 30 | 2/9 cells\n✅⬜⬜\n⬜⬜✅\n⬜⬜⬜\n\nPlay at: playstreakle.com/faceoff')
})
