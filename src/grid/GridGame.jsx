import { useState } from 'react'
import Archive from '../Archive'
import DateLine from '../DateLine'
import GameShell from '../GameShell'
import { PAGE_SEO, useSeo } from '../seo'
import { useBoardDate } from '../useBoardDate'
import { useStreak } from '../useStreak'
import GridBoard from './GridBoard'
import { gridCss } from './gridCss.js'
import { formatDate } from './wording.js'

/**
 * The page all three grid games are: Faceoff, Gridiron and Knockout each pass
 * their own `game`, so a page loads no other game's answers.
 *
 * @param {object} props
 * @param {ReturnType<import('./defineGridGame.js').defineGridGame>} props.game
 */
export default function GridGame({ game }) {
  const { streak } = useStreak(game.key)
  useSeo(PAGE_SEO[game.key])
  const [showArchive, setShowArchive] = useState(false)
  const { seedDate, isToday, boardKey, selectDate } = useBoardDate()

  return (
    <GameShell game={game.key} date={<DateLine date={formatDate(seedDate)} streak={isToday ? streak : 0} />}
      howTo={game.howTo(game.cellMax)} onArchive={() => setShowArchive(true)}>
      <style>{gridCss(game)}</style>

      {/* Keyed by date: picking a puzzle in the Archive starts a fresh board. */}
      <GridBoard key={boardKey} game={game} seedDate={seedDate} isToday={isToday} />

      {showArchive && (
        <Archive game={game.key} onSelectDate={selectDate} onClose={() => setShowArchive(false)} />
      )}
    </GameShell>
  )
}
