import { useEffect, useRef } from 'react'

/**
 * Moves focus once the next render lands: a move can unmount the element that
 * had it (the search panel, a match, the submit button). The caller names the
 * target with a function, read only then.
 *
 * @returns {(target: () => HTMLElement|null|undefined) => void}
 */
export function useFocusAfterRender() {
  const next = useRef(null)
  useEffect(() => {
    const target = next.current
    next.current = null
    target?.()?.focus()
  })
  return (target) => { next.current = target }
}
