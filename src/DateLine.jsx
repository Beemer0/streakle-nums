// A game's date line (GameShell's `date`): the puzzle date, then the player's
// streak on the same line. The streak arrives late (after useStreak's reads)
// and shows while today is still unplayed, so it must cost the board no
// height: on a line of its own it pushed the board and its controls ~26px down
// mid-play, the bottom row off a short phone and under a thumb mid-tap (F262).
// Its fixed line-height keeps the emoji font's taller metrics out of the line.
const STREAK = { whiteSpace: 'nowrap', lineHeight: 1, color: 'var(--gold)', fontWeight: 600 }
const SEPARATOR = { color: 'var(--muted)', fontWeight: 400 }

/**
 * @param {object} props
 * @param {string} props.date - the puzzle date, formatted
 * @param {number} props.streak - the player's streak; 0 (a guest, no streak,
 *   or an Archive replay, whose date it would seem to describe) shows the date alone
 */
export default function DateLine({ date, streak }) {
  if (!(streak > 0)) return date
  return (
    <>
      {date}<span className="sr-only">,</span>{' '}
      <span style={STREAK}>
        <span style={SEPARATOR} aria-hidden="true">·</span>
        {' '}<span aria-hidden="true">🔥</span> {streak} day streak
      </span>
    </>
  )
}
