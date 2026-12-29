import { useCallback, useRef, useState } from 'react'

const FLASH_MS = 2500

// The toast's text. Each flash is a new { text, n }: PoolFrame gives it its own
// node (keyed by n) inside an always-mounted alert region, so screen readers
// hear it (the same text twice included), and an older flash's timer never
// clears a newer one early.
export function useFlash() {
  const [flash, setFlash] = useState(null)
  const count = useRef(0)
  const showFlash = useCallback((text) => {
    count.current += 1
    const n = count.current
    setFlash({ text, n })
    setTimeout(() => setFlash(shown => (shown?.n === n ? null : shown)), FLASH_MS)
  }, [])
  return [flash, showFlash]
}
