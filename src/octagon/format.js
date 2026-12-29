// The viewer's local timezone abbreviation, same approach as Bracket.
export const TZ_ABBR = (() => {
  try {
    return new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
      .formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value ?? ''
  } catch { return '' }
})()

export function fmtDay(iso) {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}
export function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}
export function fmtShort(iso) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })
}
export function boutLabel(f) {
  return f.bout_order === 1 ? 'Main event' : f.bout_order === 2 ? 'Co-main event' : `Bout ${f.bout_order}`
}
export const fightLabel = (f) => `${f.fighter_a} vs ${f.fighter_b}`
export const plural = (n, word) => `${n} ${word}${n !== 1 ? 's' : ''}`

// datetime-local <-> ISO for the admin event form.
export function toLocalInput(iso) {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
