import { useEffect, useId, useRef } from 'react'
import { isSecondTap, spotOf } from '../doubleTap'

const FOCUS_DELAY_MS = 50
const PINCH_ZOOMED = 1.01

/**
 * On a short phone the keyboard covers the page's lower part: when matches
 * appear (or the keyboard resizes the visible area), scroll just enough to
 * show the list, never pushing the search box above the top. A pinch-zoomed
 * view is the player's own, so it is left alone.
 */
function useRevealList(panelRef, listRef, shownCount) {
  useEffect(() => {
    if (!shownCount) return
    const vv = window.visualViewport
    const reveal = () => {
      if (!panelRef.current || !listRef.current || vv?.scale > PINCH_ZOOMED) return
      const top = vv ? vv.offsetTop : 0
      const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight
      const by = Math.min(listRef.current.getBoundingClientRect().bottom - bottom,
        panelRef.current.getBoundingClientRect().top - top)
      if (by > 0) window.scrollBy(0, by)
    }
    reveal()
    vv?.addEventListener('resize', reveal)
    return () => vv?.removeEventListener('resize', reveal)
  }, [panelRef, listRef, shownCount])
}

/**
 * A pick closes the list and shortens the page, so anything can come up under
 * the finger: Submit, Cancel, another cell, the footer's link. The second tap
 * of a double tap on a match is stopped before any of them hears it, press and
 * all: a mouse's would take focus off Submit, and Enter with it. A quick click
 * anywhere else on the page is meant, and goes through.
 *
 * @returns {(e: import('react').MouseEvent) => void} marks the tap that picked
 */
function useSecondTapGuard() {
  const firstTap = useRef({ at: -Infinity, spot: undefined })
  useEffect(() => {
    const swallow = (e) => {
      if (!isSecondTap(e, firstTap.current.at, firstTap.current.spot)) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('mousedown', swallow, true)
    window.addEventListener('click', swallow, true)
    return () => {
      window.removeEventListener('mousedown', swallow, true)
      window.removeEventListener('click', swallow, true)
    }
  }, [])
  return (e) => { if (e.detail > 0) firstTap.current = { at: e.timeStamp, spot: spotOf(e) } }
}

function Match({ game, answer, isLast, onChoose, onKeyDown }) {
  return (
    <div className={`${game.classPrefix}-opt`} role="button" tabIndex={0} onClick={onChoose} onKeyDown={onKeyDown} style={{
      padding: '10px 14px', cursor: 'pointer', fontSize: 13,
      borderBottom: isLast ? 'none' : '1px solid var(--border)', transition: 'background 0.15s',
    }}>
      <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{answer.n}</span>
      {game.renderHint?.(answer)}
    </div>
  )
}

/**
 * The search under the board, open while a cell is: the box, its matches, then
 * Cancel and the game's own submit button.
 *
 * @param {object} props
 * @param {ReturnType<import('./defineGridGame.js').defineGridGame>} props.game
 * @param {string} props.id - the open cell's aria-controls
 * @param {[number, number]} props.cell - the open cell; a new array each time one is opened
 * @param {[string, string]} props.headers - its row's and column's names
 * @param {ReturnType<import('./useAnswerSearch.js').useAnswerSearch>} props.search
 * @param {(target: () => HTMLElement|null|undefined) => void} props.focusAfterRender
 * @param {import('react').RefObject<HTMLElement>} props.inputRef
 * @param {() => void} props.onCancel
 * @param {() => void} props.onSubmit
 */
export default function SearchPanel({ game, id, cell, headers, search, focusAfterRender, inputRef, onCancel, onSubmit }) {
  const { query, pick, matches, isHidden, emptyText } = search
  const { league, noun, classPrefix, SubmitButton } = game
  const shownCount = isHidden ? 0 : matches.length
  const panelRef = useRef(null)
  const listRef = useRef(null)
  const submitRef = useRef(null)
  const hintId = useId()

  useRevealList(panelRef, listRef, shownCount)
  const markTap = useSecondTapGuard()

  // The search box takes focus whenever a cell opens.
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY_MS)
    return () => clearTimeout(timer)
  }, [cell, inputRef])

  const choose = (answer) => {
    search.choose(answer)
    focusAfterRender(() => submitRef.current)
  }
  const tapMatch = (e, answer) => {
    markTap(e)
    choose(answer)
  }

  // Escape closes the match list first, then the search (back to its cell).
  const handlePanelKey = (e) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    if (!shownCount) { onCancel(); return }
    search.hide()
    // Leave the closing list now; queued too, so no older target can win.
    inputRef.current?.focus()
    focusAfterRender(() => inputRef.current)
  }

  // Down Arrow moves into the matches (bringing back a list Escape hid);
  // Enter picks the first one shown.
  const handleInputKey = (e) => {
    if (!matches.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!isHidden) { listRef.current?.children[0]?.focus(); return }
      search.show()
      focusAfterRender(() => listRef.current?.children[0])
    } else if (e.key === 'Enter' && !isHidden) {
      e.preventDefault()
      choose(matches[0])
    }
  }

  // A match: Enter or Space picks it; the arrows move between matches (Up
  // from the first goes back to the search box).
  const handleMatchKey = (e, i) => {
    const rows = listRef.current?.children
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(matches[i]) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); rows?.[Math.min(i + 1, matches.length - 1)]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (i ? rows?.[i - 1] : inputRef.current)?.focus() }
  }

  return (
    <div id={id} ref={panelRef} onKeyDown={handlePanelKey} style={{ marginTop: 16, width: '100%', maxWidth: 340, padding: '0 12px', boxSizing: 'border-box', animation: 'slideUp 0.3s ease' }}>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 6, textAlign: 'center' }}>{headers[0]} × {headers[1]}</div>
      <span id={hintId} className="sr-only">Down Arrow moves through the matches; Enter picks the first.</span>
      <input ref={inputRef} className={`${classPrefix}-search`} value={query} onChange={e => search.change(e.target.value)} onKeyDown={handleInputKey}
        placeholder={`Search ${league} ${noun}...`}
        aria-label={`Search ${league} ${noun} for ${headers.join(' and ')}`} aria-describedby={hintId}
        autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
        style={{ width: '100%', boxSizing: 'border-box', background: 'var(--surface)', border: `2px solid ${pick ? 'var(--success)' : 'var(--gold)'}`, borderRadius: 8, color: 'var(--ink)', fontSize: 16, padding: '10px 14px' }}
      />
      {shownCount > 0 && (
        <div ref={listRef} role="group" aria-label={`Matching ${noun}s`} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, marginTop: 4, overflow: 'hidden' }}>
          {matches.map((answer, i) => (
            <Match key={answer.n} game={game} answer={answer} isLast={i === matches.length - 1}
              onChoose={e => tapMatch(e, answer)} onKeyDown={e => handleMatchKey(e, i)} />
          ))}
        </div>
      )}
      {emptyText && (
        <div style={{ color: 'var(--text-2)', fontSize: 12, textAlign: 'center', marginTop: 8 }}>{emptyText}</div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button type="button" onClick={onCancel} style={{ flex: 1, background: 'none', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--gold)', cursor: 'pointer', fontSize: 12, padding: '8px' }}>Cancel</button>
        <SubmitButton ref={submitRef} pick={pick} onSubmit={onSubmit} />
      </div>
    </div>
  )
}
