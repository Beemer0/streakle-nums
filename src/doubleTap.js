// Two taps closer than this may be one double tap.
const DOUBLE_TAP_MS = 500

/**
 * Whether a click is the second tap of a double tap whose first landed on
 * something else. A first tap that closes a list brings what is below it up
 * under the finger, where the second is no press of that. A key's click has
 * no click count (`detail` is 0), so the keyboard is never held back.
 *
 * @param {MouseEvent | import('react').MouseEvent} e - the click, or its mousedown
 * @param {number} firstTapAt - the first tap's own `timeStamp`: when it was
 *   made, however late a busy page got round to it
 */
export const isSecondTap = (e, firstTapAt) => e.detail > 0 && e.timeStamp - firstTapAt < DOUBLE_TAP_MS
