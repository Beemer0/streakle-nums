import { useEffect, useState } from 'react'

const PIECES = 30
const ROUND_ABOVE = 10 // px: the bigger pieces are dots
const CLEAR_MS = 1600

const between = ([from, to]) => from + Math.random() * (to - from)

/** One burst over a board just won; it takes itself down once it has fallen. */
export default function Confetti({ colors, left, size, maxDelay }) {
  const [pieces, setPieces] = useState(() => Array.from({ length: PIECES }, (_, id) => ({
    id, left: between(left), size: between(size), delay: Math.random() * maxDelay, color: colors[id % colors.length],
  })))

  useEffect(() => {
    const id = setTimeout(() => setPieces([]), CLEAR_MS)
    return () => clearTimeout(id)
  }, [])

  return pieces.map(p => (
    <div key={p.id} style={{
      position: 'fixed', left: `${p.left}%`, top: '28%', width: p.size, height: p.size, background: p.color,
      borderRadius: p.size > ROUND_ABOVE ? '50%' : 2, animation: `confetti 1.3s ${p.delay}ms ease forwards`,
      pointerEvents: 'none', zIndex: 100,
    }} />
  ))
}
