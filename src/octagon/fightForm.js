// The admin's add and edit forms share these fields.
export const EMPTY_FIGHT = { a: '', b: '', wc: '', rounds: 3, favorite: '' }

export const toFightForm = (f) => ({
  a: f.fighter_a, b: f.fighter_b, wc: f.weight_class ?? '', rounds: f.rounds, favorite: f.favorite ?? '',
})

/**
 * The form as `fights` columns.
 *
 * @param {typeof EMPTY_FIGHT} form
 * @returns {{ fields?: object, error?: string }} `error` says what to fix first
 */
export function readFightForm(form) {
  const fighter_a = form.a.trim()
  const fighter_b = form.b.trim()
  if (!fighter_a || !fighter_b) return { error: 'Both fighter names are required' }
  return {
    fields: {
      fighter_a, fighter_b,
      weight_class: form.wc.trim() || null,
      rounds: form.rounds,
      favorite: form.favorite || null,
    },
  }
}
