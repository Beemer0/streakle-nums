import { Fragment } from 'react'
import { clickableProps } from '../a11y'
import { cellKey } from './board.js'

function HeaderCell({ game, header }) {
  return (
    <div className={`${game.classPrefix}-head`} style={{
      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
    }}>
      {game.renderArt(header)}
      <div style={{ fontSize: 9, fontWeight: 700, color: game.colorOf(header), lineHeight: 1.2, marginTop: 3, overflowWrap: 'anywhere' }}>{game.labelOf(header)}</div>
    </div>
  )
}

const cellColors = (filled, isActive) => {
  if (filled) return { background: 'var(--correct-wash)', border: '2px solid var(--success)' }
  if (isActive) return { background: 'var(--surface-gold)', border: '2px solid var(--gold)' }
  return { background: 'var(--surface)', border: '2px solid var(--border)' }
}

/**
 * One answer cell. Open cells are buttons named by their criteria; a locked
 * cell names itself through its content (an image role).
 */
function AnswerCell({ classPrefix, id, name, filled, isOpen, isActive, isShaking, isRestored, panelId, onOpen }) {
  const label = `${name}: ${filled ? `${filled.player.n}, +${filled.score} points` : 'empty'}`
  const reveal = filled && !isRestored ? 'cellReveal 0.35s ease' : 'none'
  return (
    <div data-cell={id} className={`${classPrefix}-cell`}
      {...clickableProps(onOpen, !isOpen)}
      aria-label={isOpen ? label : undefined}
      aria-expanded={isOpen ? isActive : undefined}
      aria-controls={isActive ? panelId : undefined}
      style={{
        ...cellColors(filled, isActive),
        borderRadius: 8, cursor: isOpen ? 'pointer' : 'default',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        textAlign: 'center', userSelect: 'none',
        animation: isShaking ? 'shake 0.45s ease' : reveal,
        transition: 'background 0.2s,border-color 0.2s',
      }}>
      {filled ? (
        <div role="img" aria-label={label}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--success-text)', marginBottom: 2 }}>+{filled.score}</div>
          {/* A name too long for a phone's cell breaks inside it rather than spill out. */}
          <div className={`${classPrefix}-name`} style={{ fontWeight: 700, color: 'var(--ink)', lineHeight: 1.3, overflowWrap: 'anywhere' }}>{filled.player.n}</div>
        </div>
      ) : isActive ? (
        <div style={{ fontSize: 11, color: 'var(--gold)' }}>Type below ↓</div>
      ) : (
        <div role={isOpen ? undefined : 'img'} aria-label={isOpen ? undefined : label} style={{ fontSize: 20, opacity: 0.2 }}>?</div>
      )}
    </div>
  )
}

/**
 * The board: a corner, three column headers, then each row's header and cells.
 *
 * @param {object} props
 * @param {ReturnType<import('./defineGridGame.js').defineGridGame>} props.game
 * @param {{ rows: string[], cols: string[] }} props.puzzle
 * @param {object} props.cells - the filled cells
 * @param {object} props.restored - the cells a reload brought back: they skip the reveal
 * @param {boolean} props.isEnded - no cell waits for a guess any more
 * @param {string|null} props.activeKey - the cell the search is open for
 * @param {string|null} props.shakeKey - the cell just missed
 * @param {string} props.panelId - the search panel's id
 * @param {(row: number, col: number) => string} props.nameOf
 * @param {(row: number, col: number) => void} props.onOpen
 * @param {import('react').Ref<HTMLElement>} props.ref
 */
export default function GridCells({ game, puzzle, cells, restored, isEnded, activeKey, shakeKey, panelId, nameOf, onOpen, ref }) {
  // Centred by its own auto margins, which (unlike centring the scroller's
  // content) let a grid too wide for the screen overflow to the right only,
  // where it scrolls, never past the left edge.
  return (
    <div style={{ overflowX: 'auto', width: '100%', display: 'flex' }}>
      <div className={`${game.classPrefix}-grid`} ref={ref}>
        <div style={{ background: 'transparent' }} />
        {puzzle.cols.map(col => <HeaderCell key={col} game={game} header={col} />)}
        {puzzle.rows.map((row, r) => (
          <Fragment key={row}>
            <HeaderCell game={game} header={row} />
            {puzzle.cols.map((col, c) => {
              const key = cellKey(r, c)
              const isOpen = !cells[key] && !isEnded
              return (
                <AnswerCell key={col} classPrefix={game.classPrefix} id={key} name={nameOf(r, c)} filled={cells[key]}
                  isOpen={isOpen} isActive={isOpen && activeKey === key} isShaking={shakeKey === key}
                  isRestored={Boolean(restored[key])} panelId={panelId} onOpen={() => onOpen(r, c)} />
              )
            })}
          </Fragment>
        ))}
      </div>
    </div>
  )
}
