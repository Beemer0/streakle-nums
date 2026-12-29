// Two taps this close, in time and on the screen, may be one double tap.
const DOUBLE_TAP_MS = 500
const DOUBLE_TAP_PX = 32

/**
 * Where on the screen a tap was. Its client coordinates alone won't say: a
 * phone's keyboard closing (as it does when a tap takes focus from a search
 * box) can slide the page back under a finger that hasn't moved.
 *
 * @param {MouseEvent | import('react').MouseEvent} e
 * @returns {{ x: number, y: number }}
 */
export const spotOf = (e) => {
  const { offsetLeft = 0, offsetTop = 0 } = globalThis.visualViewport ?? {}
  return { x: e.clientX - offsetLeft, y: e.clientY - offsetTop }
}

const isNear = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= DOUBLE_TAP_PX

/**
 * Whether a click is the second tap of a double tap whose first landed on
 * something else. A first tap that closes a list brings what is below it up
 * under the finger, where the second is no press of that. A key's click has
 * no click count (`detail` is 0), so the keyboard is never held back.
 *
 * @param {MouseEvent | import('react').MouseEvent} e - the click, or its mousedown
 * @param {number} firstTapAt - the first tap's own `timeStamp`: when it was
 *   made, however late a busy page got round to it
 * @param {{ x: number, y: number }} [firstSpot] - the first tap's `spotOf`: a
 *   click away from it is one of its own. Left out, the time alone decides.
 */
export const isSecondTap = (e, firstTapAt, firstSpot) =>
  e.detail > 0 && e.timeStamp - firstTapAt < DOUBLE_TAP_MS && (!firstSpot || isNear(spotOf(e), firstSpot))
