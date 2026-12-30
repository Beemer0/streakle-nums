import { useEffect, useId, useMemo, useRef, useState } from 'react'
import ResultCard from '../ResultCard'
import { saveResult } from '../saveResult'
import { TAKEN_OVER } from '../checkpointSlot'
import { useAnnouncer } from '../useAnnouncer'
import { useOtherTab } from '../useOtherTab'
import Confetti from './Confetti'
import GridCells from './GridCells'
import SearchPanel from './SearchPanel'
import { EMPTY_BOARD, boardOf, cellKey, isPlaced, nextEmpty } from './board.js'
import { readCheckpoint, writeCheckpoint } from './checkpoint.js'
import { useAnswerSearch } from './useAnswerSearch.js'
import { useFocusAfterRender } from './useFocusAfterRender.js'
import { guessText, refusedText, shareText } from './wording.js'

const SHAKE_MS = 500
const FEW_GUESSES = 3
const NOTE_MS = 1800

function ScoreLine({ board, isTight }) {
  const { won, gameOver, guessesLeft, totalScore } = board
  const status = won ? 'Complete!' : gameOver ? 'Game over' : `${guessesLeft} guess${guessesLeft !== 1 ? 'es' : ''} left`
  return (
    <div style={{ display: 'flex', gap: 24, marginBottom: isTight ? 8 : 12, fontSize: 14 }}>
      <div style={{ color: 'var(--gold)', fontWeight: 700 }}>Score: {totalScore}</div>
      <div style={{ color: guessesLeft <= FEW_GUESSES ? 'var(--danger)' : 'var(--gold)', fontWeight: 700 }}>{status}</div>
    </div>
  )
}

// A short word over the page, for the eye (it is announced too). It sits over
// the header's How to play and Archive, so taps go through it.
function Note({ children }) {
  return (
    <div className="grid-note" aria-hidden="true" style={{
      position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)', zIndex: 60, pointerEvents: 'none',
      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 20px',
      fontSize: 14, fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap',
    }}>{children}</div>
  )
}

/**
 * One day's board. GridGame keys it by date, so another day (or leaving a
 * replay) starts from scratch.
 *
 * @param {object} props
 * @param {ReturnType<import('./defineGridGame.js').defineGridGame>} props.game
 * @param {string} props.seedDate
 * @param {boolean} props.isToday - the live board, not an Archive replay (replays never save)
 */
export default function GridBoard({ game, seedDate, isToday }) {
  const puzzle = useMemo(() => game.getDailyPuzzle(seedDate), [game, seedDate])
  // Today's board resumes from its checkpoint (read once, on mount): an ended
  // one stays ended, with no confetti or reveal.
  const [initial] = useState(() => (isToday && readCheckpoint(game, seedDate, puzzle)) || EMPTY_BOARD)
  const [board, setBoard] = useState(initial)
  const [activeCell, setActiveCell] = useState(null)
  const [shakeKey, setShakeKey] = useState(null)
  const [isCelebrating, setIsCelebrating] = useState(false)
  const [note, setNote] = useState(null)
  const gridRef = useRef(null)
  const inputRef = useRef(null)
  const resultRef = useRef(null)
  const panelId = useId()
  const [announce, liveRegion] = useAnnouncer()
  const focusAfterRender = useFocusAfterRender()

  const { cells, guessesLeft, totalScore } = board
  const isEnded = board.won || board.gameOver
  const search = useAnswerSearch({ game, cells, announce })

  useEffect(() => {
    if (!shakeKey) return
    const timer = setTimeout(() => setShakeKey(null), SHAKE_MS)
    return () => clearTimeout(timer)
  }, [shakeKey])

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  const headersOf = (row, col) => [game.labelOf(puzzle.rows[row]), game.labelOf(puzzle.cols[col])]
  const cellEl = (key) => gridRef.current?.querySelector(`[data-cell="${key}"]`)

  const openCell = (row, col) => {
    setActiveCell([row, col])
    search.clear()
  }

  const cancelSearch = () => {
    const key = cellKey(...activeCell)
    focusAfterRender(() => cellEl(key))
    setActiveCell(null)
    search.clear()
  }

  const { tookOver, noteWrite } = useOtherTab({
    slot: game.checkpointKey,
    isToday,
    isInPlay: () => !isEnded,
    read: () => readCheckpoint(game, seedDate, puzzle),
    show: (theirs) => {
      // Focus in the search, which closes, or on a cell the other tab filled
      // goes on to the open cell or the next one; anywhere else it stays.
      const focused = document.activeElement
      const key = focused?.closest('[data-cell]')?.dataset.cell
        ?? (activeCell && document.getElementById(panelId)?.contains(focused) ? cellKey(...activeCell) : null)
      if (theirs.won || theirs.gameOver) {
        if (!focused?.closest('[role="dialog"]')) focusAfterRender(() => resultRef.current)
      } else if (key) {
        focusAfterRender(() => cellEl(theirs.cells[key] ? nextEmpty(key, theirs.cells) : key))
      }
      setBoard(theirs)
      setActiveCell(null)
      setShakeKey(null)
      search.clear()
      setNote(TAKEN_OVER)
      announce(TAKEN_OVER)
    },
  })

  // Saves the result, if the guess ended the board, then the checkpoint:
  // saveResult queues the result on disk synchronously, so a day can't be
  // recorded as finished and then lost.
  const record = (next) => {
    if (!isToday) return
    if (next.won || next.gameOver) {
      saveResult({ game: game.key, puzzleDate: seedDate, completed: next.won, score: next.totalScore })
    }
    writeCheckpoint(game, seedDate, next)
    noteWrite()
  }

  const submit = () => {
    const player = search.pick
    if (!activeCell || !player || tookOver()) return
    search.clear()
    // Never offered (see useAnswerSearch); should a placed player get here
    // anyway, he costs no guess: with nine guesses for nine cells, that would
    // cost the board.
    if (isPlaced(cells, player.n)) {
      announce(refusedText(player.n, guessesLeft))
      focusAfterRender(() => inputRef.current)
      return
    }
    const [row, col] = activeCell
    const key = cellKey(row, col)
    const fits = game.fitsOn(seedDate)
    const isRight = fits(player, puzzle.rows[row]) && fits(player, puzzle.cols[col])
    const score = isRight ? game.scoreOf(player) : null
    const next = boardOf(isRight ? { ...cells, [key]: { player, score } } : cells, guessesLeft - 1)
    const hasEnded = next.won || next.gameOver

    setBoard(next)
    if (isRight || hasEnded) setActiveCell(null)
    if (!isRight) setShakeKey(key)
    if (next.won) setIsCelebrating(true)
    record(next)
    announce(guessText(player.n, score, next))
    if (hasEnded) focusAfterRender(() => resultRef.current)
    else if (isRight) focusAfterRender(() => cellEl(nextEmpty(key, next.cells)))
    else focusAfterRender(() => inputRef.current)
  }

  return (
    <>
      {liveRegion}
      {note && <Note>{note}</Note>}
      {isCelebrating && <Confetti {...game.confetti} />}
      {game.Legend && <game.Legend />}
      <ScoreLine board={board} isTight={Boolean(game.Legend)} />

      <GridCells ref={gridRef} game={game} puzzle={puzzle} cells={cells} restored={initial.cells} isEnded={isEnded}
        activeKey={activeCell && cellKey(...activeCell)} shakeKey={shakeKey} panelId={panelId}
        nameOf={(row, col) => headersOf(row, col).join(' and ')} onOpen={openCell} />

      {activeCell && !isEnded && (
        <SearchPanel game={game} id={panelId} cell={activeCell} headers={headersOf(...activeCell)} search={search}
          focusAfterRender={focusAfterRender} inputRef={inputRef} onCancel={cancelSearch} onSubmit={submit} />
      )}

      {isEnded && (
        <ResultCard ref={resultRef} game={game.key} outcome={board.won ? 'won' : 'lost'}
          title={board.won ? game.result.won : game.result.lost} shareText={() => shareText(game, seedDate, board)}>
          <div className="rc-headline">{game.result.score}: {totalScore}</div>
          <div className="rc-detail">{Object.keys(cells).length}/9 cells filled</div>
        </ResultCard>
      )}
    </>
  )
}
