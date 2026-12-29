// Each game keeps the live day's board in one localStorage slot. A tab left
// open since an earlier day keeps the board it was dealt, so its moves must
// not replace a later day's board there: today's would reload fresh, refunding
// moves or wiping a finish. Only a later date up to the real today counts — a
// slot dated in the future (a clock that was set ahead, travelling west) never
// blocks a write, and nor does an unreadable one. YYYY-MM-DD compares as dates.
export function slotHoldsLaterDay(key, date) {
  try {
    const stored = JSON.parse(localStorage.getItem(key))?.date
    return typeof stored === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(stored) &&
      stored > date && stored <= new Date().toLocaleDateString('en-CA')
  } catch { return false }
}

// The slot's text as it stands; null when it is empty or storage is blocked.
export function storedCheckpoint(key) {
  try { return localStorage.getItem(key) } catch { return null }
}

// Two tabs on the same day share the slot, and the one played last holds the
// day: a tab left behind must not write its older board back, or a finished
// day reopens. Returns the slot's text if another tab wrote it, null if it is
// still `ours`: the text the board on screen was read from, or the last this
// tab wrote.
export function storedElsewhere(key, ours) {
  const stored = storedCheckpoint(key)
  return ours.includes(stored) ? null : stored
}

// What a game says when it shows another tab's board in place of its own.
export const TAKEN_OVER = 'Updated from your other tab'
