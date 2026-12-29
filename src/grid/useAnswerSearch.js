import { useEffect, useRef, useState } from 'react'
import { noMatchText } from './wording.js'

// How long typing must pause before screen readers hear the match count.
const COUNT_DELAY_MS = 700
const MAX_MATCHES = 8

/**
 * The search box's state: what is typed, the matches it lists and the answer
 * picked from them.
 *
 * @param {object} options
 * @param {ReturnType<import('./defineGridGame.js').defineGridGame>} options.game
 * @param {object} options.cells - the filled cells: nobody on them is offered again
 * @param {(text: string) => void} options.announce
 */
export function useAnswerSearch({ game, cells, announce }) {
  const [query, setQuery] = useState('')
  const [pick, setPick] = useState(null)
  // Escape hides the matches but keeps them: the search still found them,
  // and Down Arrow brings them back.
  const [isHidden, setIsHidden] = useState(false)
  const countTimer = useRef(null)

  useEffect(() => {
    const timer = countTimer
    return () => clearTimeout(timer.current)
  }, [])

  const isSearch = (text) => text.trim() !== '' && text.length >= game.minQuery
  const matchesFor = (text) => {
    if (!isSearch(text)) return []
    const placed = new Set(Object.values(cells).map(cell => cell.player.n))
    return game.search.find(text, { exclude: placed, limit: MAX_MATCHES })
  }
  // A pick fills the box with the name and closes the matches.
  const matches = pick ? [] : matchesFor(query)

  const cancelCount = () => clearTimeout(countTimer.current)

  const change = (text) => {
    cancelCount()
    setQuery(text)
    setPick(null)
    setIsHidden(false)
    if (!isSearch(text)) return
    const count = matchesFor(text).length
    const said = count ? `${count} ${count === 1 ? 'match' : 'matches'} shown` : noMatchText(game, cells, text)
    countTimer.current = setTimeout(() => announce(said), COUNT_DELAY_MS)
  }

  const choose = (answer) => {
    cancelCount()
    setPick(answer)
    setQuery(answer.n)
  }

  const clear = () => {
    cancelCount()
    setQuery('')
    setPick(null)
    setIsHidden(false)
  }

  const hide = () => {
    cancelCount()
    setIsHidden(true)
  }

  return {
    query, pick, matches, isHidden, change, choose, clear, hide,
    show: () => setIsHidden(false),
    emptyText: isSearch(query) && !pick && !matches.length ? noMatchText(game, cells, query) : null,
  }
}
