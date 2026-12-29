import { describe, it, expect } from 'vitest'
import { isSecondTap } from './doubleTap'

describe('isSecondTap', () => {
  it('is true only within half a second of the first tap', () => {
    expect(isSecondTap({ detail: 1, timeStamp: 1499 }, 1000)).toBe(true)
    expect(isSecondTap({ detail: 1, timeStamp: 1500 }, 1000)).toBe(false)
  })

  it('counts a double click with the mouse, and never a key', () => {
    expect(isSecondTap({ detail: 2, timeStamp: 1100 }, 1000)).toBe(true)
    expect(isSecondTap({ detail: 0, timeStamp: 1100 }, 1000)).toBe(false)
  })

  it('is false when there was no first tap', () => {
    expect(isSecondTap({ detail: 1, timeStamp: 0 }, -Infinity)).toBe(false)
  })
})
