import { useEffect, useState, useSyncExternalStore } from 'react'

// 30s-bucket clock (same as Bracket) so the event-start lock flips without a
// reload; the lock that matters is server-side (RLS checks starts_at > now()).
const NOW_BUCKET_MS = 30000
const subscribeClock = (cb) => {
  const t = setInterval(cb, 5000)
  return () => clearInterval(t)
}
const getNowBucket = () => Math.floor(Date.now() / NOW_BUCKET_MS)
export function useNow() {
  return useSyncExternalStore(subscribeClock, getNowBucket) * NOW_BUCKET_MS
}

// When the tab last came back into view: 0 if it was never hidden, null while
// it is.
export function useShownSince() {
  const [shownSince, setShownSince] = useState(() => (document.hidden ? null : 0))
  useEffect(() => {
    const onChange = () => setShownSince(document.hidden ? null : Date.now())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  return shownSince
}
