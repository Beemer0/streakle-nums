// Shared streak rule: Home's rows, every game's streak line and the Archive's
// streak card all show what this returns.

// saveResult fires this on window once a result is in the database (detail:
// { userId, game, puzzleDate, completed }), so a streak on screen can catch up.
export const RESULT_SAVED = 'streakle:result-saved'

// The calendar day before a YYYY-MM-DD date. UTC maths: a date string has no
// time zone, so no clock change can skip or repeat a day.
function dayBefore(date) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

/**
 * The streak a player has on `today`, from their results for one game. A
 * streak lives until the end of the first day it misses: while today has no
 * result it is the run ending yesterday, at risk (play today to keep it); once
 * today is won it includes today; a loss today ends it.
 *
 * @param {Iterable<{ puzzle_date: string, completed: boolean | null }>} results - game_results rows, any order
 * @param {string} today - the player's local date, YYYY-MM-DD
 * @returns {{ streak: number, atRisk: boolean }}
 */
export function streakStatus(results, today) {
  const won = new Set()
  let lostToday = false
  for (const r of results) {
    if (r.completed === true) won.add(r.puzzle_date)
    else if (r.completed === false && r.puzzle_date === today) lostToday = true
  }
  if (lostToday && !won.has(today)) return { streak: 0, atRisk: false }

  let day = won.has(today) ? today : dayBefore(today)
  let streak = 0
  while (won.has(day)) {
    streak++
    day = dayBefore(day)
  }
  return { streak, atRisk: streak > 0 && !won.has(today) }
}
