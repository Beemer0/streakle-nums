import { useState } from 'react'

const CONFIRM_MS = 3500

// Two-tap confirm for deletes: the first tap on a key asks ("Sure?"), a
// second one before it lapses runs the action.
export function useConfirmTap() {
  const [askingKey, setAskingKey] = useState(null)
  const confirmTap = (key, action) => {
    if (askingKey === key) { setAskingKey(null); action(); return }
    setAskingKey(key)
    setTimeout(() => setAskingKey(k => (k === key ? null : k)), CONFIRM_MS)
  }
  return { askingKey, confirmTap }
}
