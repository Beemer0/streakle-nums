import GridGame from './grid/GridGame'
import SubmitButton from './grid/SubmitButton'
import TeamArt from './grid/TeamArt'
import { defineGridGame } from './grid/defineGridGame'
import { TEAMS, AWARDS, NFL_LOGO } from './gridiron/data'
import { PLAYERS, getDailyPuzzle, fitsOn } from './gridiron/puzzle'
import { AKA } from './gridiron/aka'

const GRIDIRON = defineGridGame({
  key: 'gridiron',
  classPrefix: 'gridiron',
  smallNamesUpTo: 371, // an 88px phone cell holds "Roethlisberger" whole at 11px
  emoji: '🏈',
  league: 'NFL',
  noun: 'player',
  answers: PLAYERS,
  aka: AKA,
  getDailyPuzzle,
  fitsOn,
  scoreOf: (player) => Math.max(5, Math.round(100 - player.f)),
  minQuery: 2,
  labelOf: (key) => AWARDS[key] || TEAMS[key] || key,
  renderArt: (key) => <TeamArt header={key} league="nfl" logo={NFL_LOGO[key]} />,
  SubmitButton,
  result: { won: '🎉 Board Complete!', lost: 'Game Over!', score: 'Final Score' },
  howTo: (cellMax) => (
    <>
      Fill the 3×3 grid with NFL players. Each player must satisfy <b>both</b> the row and column criteria.<br/><br/>
      Rows and columns can be <b>NFL teams</b> (player played for that franchise — a St. Louis Rams player counts for the Rams) or <b>awards</b> (player won that award).<br/><br/>
      Each player can only be used <b>once</b>. You have <b>9 guesses</b> — one per cell.<br/><br/>
      🏆 Rarer answers = higher score: up to {cellMax} points a cell.
    </>
  ),
})

export default function GridironGame() {
  return <GridGame game={GRIDIRON} />
}
