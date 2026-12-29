import { slotHoldsLaterDay } from '../checkpointSlot.js'
import { MAX_GUESSES, boardOf } from './board.js'

// Today's checkpoint: each filled cell's answer (by name) and the guesses
// left, so a reload can never refund a guess or revive a finished board. The
// score and the outcome follow from them. Archive replays never touch it.
const VERSION = 1
const CELL_KEY = /^([0-2])-([0-2])$/

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/**
 * The board stored for `date`, or null when there is none, it is another
 * day's, or anything in it could not have been played.
 */
export function readCheckpoint(game, date, { rows, cols }) {
  try {
    const cp = JSON.parse(localStorage.getItem(game.checkpointKey))
    if (!cp || cp.v !== VERSION || cp.date !== date) return null
    if (!Number.isInteger(cp.left) || cp.left < 0 || cp.left > MAX_GUESSES) return null
    if (!isObject(cp.cells)) return null
    const entries = Object.entries(cp.cells)
    if (entries.length > MAX_GUESSES - cp.left) return null // every filled cell cost a guess
    if (new Set(entries.map(([, name]) => name)).size < entries.length) return null

    const fits = game.fitsOn(date)
    const cells = {}
    for (const [key, name] of entries) {
      const at = CELL_KEY.exec(key)
      const player = game.answerByName.get(name)
      if (!at || !player || !fits(player, rows[at[1]]) || !fits(player, cols[at[2]])) return null
      cells[key] = { player, score: game.scoreOf(player) }
    }
    return boardOf(cells, cp.left)
  } catch { return null }
}

export function writeCheckpoint(game, date, { cells, guessesLeft }) {
  try {
    // Never replace a later day's board (see checkpointSlot.js).
    if (slotHoldsLaterDay(game.checkpointKey, date)) return
    const names = Object.fromEntries(Object.entries(cells).map(([key, cell]) => [key, cell.player.n]))
    localStorage.setItem(game.checkpointKey, JSON.stringify({ v: VERSION, date, cells: names, left: guessesLeft }))
  } catch { /* storage unavailable */ }
}
