import { useCallback, useEffect, useRef, useState } from 'react'
import { storedCheckpoint, storedElsewhere } from './checkpointSlot'

/**
 * Keeps a tab left behind from writing its older board over one another tab
 * has played on (see storedElsewhere). A game asks `tookOver()` before it
 * plays a move: true means the slot held another tab's board, which is now on
 * screen instead, so the move was for a board this tab no longer has. The
 * same happens as soon as the tab is looked at again.
 *
 * Mines and Scramble have a clock to settle too, so they do this themselves.
 *
 * @param {object} game
 * @param {string} game.slot - its localStorage key
 * @param {boolean} game.isToday - the live board; an Archive replay never reads the slot
 * @param {() => boolean} game.isInPlay - not over, and no move still landing
 * @param {() => object|null} game.read - today's board as the slot has it, null if it holds none
 * @param {(board: object) => void} game.show - puts that board on screen in place of this tab's
 * @returns {{ tookOver: () => boolean, noteWrite: () => void }} `noteWrite`: call after each write
 */
export function useOtherTab(game) {
  // The slot's text the board on screen was read from. It changes only with
  // the render that shows another board, so nothing can play the old one on.
  const [from, setFrom] = useState(() => (game.isToday ? storedCheckpoint(game.slot) : null))
  const lastWrite = useRef(null)

  const check = () => {
    if (!game.isToday || !game.isInPlay()) return false
    const theirs = storedElsewhere(game.slot, [from, lastWrite.current])
    const board = theirs && game.read()
    if (!board) return false
    setFrom(theirs)
    game.show(board)
    return true
  }
  const latestCheck = useRef(check)
  useEffect(() => { latestCheck.current = check })
  const tookOver = useCallback(() => latestCheck.current(), [])

  useEffect(() => {
    const onShow = () => { if (document.visibilityState !== 'hidden') tookOver() }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('pageshow', onShow)
    return () => {
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('pageshow', onShow)
    }
  }, [tookOver])

  const noteWrite = useCallback(() => { lastWrite.current = storedCheckpoint(game.slot) }, [game.slot])
  return { tookOver, noteWrite }
}
