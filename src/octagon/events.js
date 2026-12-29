// Which event the page is about, and how its picks rank: pure functions over
// the pool's rows, no Supabase.
import { scoreEvent, eventRanking } from './scoring'

const DAY_MS = 24 * 60 * 60 * 1000
// An event nobody finishes grading can't hold the page (or the polling) for
// longer than this.
const UNGRADED_MAX_MS = 7 * DAY_MS
// A graded event stays up this long after its start, so the page doesn't jump
// to the next card the moment the last fight is graded.
const GRADED_MAX_MS = DAY_MS
// A fight counts as graded from its winner alone (a DQ has no method), so the
// last one's method and round, or a corrected slip, come after that: the event
// is polled this much longer.
const GRADED_GRACE_MS = 30 * 60 * 1000

export const startTime = (event) => new Date(event.starts_at).getTime()
export const byStart = (a, b) => startTime(a) - startTime(b)
export const fightsOf = (event, fights) => fights.filter(f => f.event_id === event.id)

const latest = (events) =>
  events.reduce((best, ev) => (best && startTime(best) >= startTime(ev) ? best : ev), null)

// Nothing left to grade: every fight has a result or was scratched.
export function isGraded(event, fights) {
  const card = fightsOf(event, fights)
  return card.length > 0 && card.every(f => f.scratched || f.winner)
}

const startedWithin = (event, now, ms) => {
  const age = now - startTime(event)
  return age >= 0 && age <= ms
}
const isLive = (event, fights, now) =>
  startedWithin(event, now, UNGRADED_MAX_MS) && !isGraded(event, fights)

// When each graded event was first seen graded, by id: `seen` brought up to
// date with the rows.
export const noteGraded = (seen, events, fights, now) => Object.fromEntries(
  events.filter(ev => isGraded(ev, fights)).map(ev => [ev.id, seen[ev.id] ?? now]))

// The event whose results may still change, or null. `gradedAt` is noteGraded's.
export function polledEvent(events, fights, gradedAt, now) {
  const isSettling = (ev) => startedWithin(ev, now, UNGRADED_MAX_MS) && now - gradedAt[ev.id] <= GRADED_GRACE_MS
  return latest(events.filter(ev => isLive(ev, fights, now) || isSettling(ev)))
}

// The event to show until the player picks one: the current card, else the
// next one, else the last one there was.
export function defaultEvent(events, fights, now) {
  const current = latest(events.filter(ev => isLive(ev, fights, now) || startedWithin(ev, now, GRADED_MAX_MS)))
  if (current) return current
  const [next] = events.filter(ev => startTime(ev) > now).sort(byStart)
  return next ?? latest(events)
}

// One event's scores by player and its leaderboard. Ties go to whoever made
// their first pick earlier.
export function rankEvent(picks, fights) {
  const firstPickAt = {}
  for (const p of picks) {
    if (!firstPickAt[p.user_id] || p.created_at < firstPickAt[p.user_id]) firstPickAt[p.user_id] = p.created_at
  }
  const scores = scoreEvent(picks, fights)
  return { scores, ranking: eventRanking(scores, firstPickAt) }
}

// The events the belt, all-time and form tables count, in the order given:
// fully graded, with at least one fight that took place.
export function gradedEvents(events, fights, picks) {
  return events
    .filter(ev => isGraded(ev, fights) && fightsOf(ev, fights).some(f => !f.scratched))
    .map(ev => ({
      id: ev.id,
      name: ev.name,
      ranking: rankEvent(picks.filter(p => p.event_id === ev.id), fightsOf(ev, fights)).ranking,
    }))
}
