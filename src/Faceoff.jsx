import GridGame from './grid/GridGame'
import SubmitButton from './grid/SubmitButton'
import TeamArt from './grid/TeamArt'
import { defineGridGame } from './grid/defineGridGame'
import { TEAMS, AWARDS, NHL_LOGO } from './faceoff/data'
import { PLAYERS, getDailyPuzzle, fitsOn } from './faceoff/puzzle'
import { AKA } from './faceoff/aka'

const FACEOFF = defineGridGame({
  key: 'faceoff',
  classPrefix: 'faceoff',
  smallNamesUpTo: 371,
  emoji: '🏒',
  league: 'NHL',
  noun: 'player',
  answers: PLAYERS,
  aka: AKA,
  getDailyPuzzle,
  fitsOn,
  scoreOf: (player) => Math.max(5, Math.round(100 - player.f)),
  minQuery: 2,
  labelOf: (key) => AWARDS[key] || TEAMS[key] || key,
  renderArt: (key) => <TeamArt header={key} league="nhl" logo={NHL_LOGO[key]} />,
  SubmitButton,
  result: { won: '🎉 Board Complete!', lost: 'Game Over!', score: 'Final Score' },
  howTo: (cellMax) => (
    <>
      Fill the 3×3 grid with NHL players. Each player must satisfy <b>both</b> the row and column criteria.<br/><br/>
      Rows and columns can be <b>NHL teams</b> (player played for that franchise — a Nordiques player counts for the Avalanche) or <b>awards</b> (player won that award).<br/><br/>
      Each player can only be used <b>once</b>. You have <b>9 guesses</b> — one per cell.<br/><br/>
      🏒 Rarer answers = higher score: up to {cellMax} points a cell.
    </>
  ),
})

export default function FaceoffGame() {
  return <GridGame game={FACEOFF} />
}
