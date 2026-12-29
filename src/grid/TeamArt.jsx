import AwardIcon from '../AwardIcon'

const SIZE = 38

/**
 * A Faceoff or Gridiron header's art: the team's logo, or the award's icon.
 * The header's written name sits below it, so both are hidden from screen
 * readers, and a logo that fails to load leaves the name alone.
 *
 * @param {object} props
 * @param {string} props.header - the criteria key
 * @param {'nhl'|'nfl'} props.league
 * @param {string} [props.logo] - ESPN's code for the team; none for an award
 */
export default function TeamArt({ header, league, logo }) {
  if (!logo) return <AwardIcon name={header} size={SIZE} />
  return (
    <img src={`https://a.espncdn.com/i/teamlogos/${league}/500/${logo}.png`} alt="" width={SIZE} height={SIZE}
      style={{ objectFit: 'contain' }} onError={e => { e.target.style.display = 'none' }} />
  )
}
