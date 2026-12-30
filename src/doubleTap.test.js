import { describe, it, expect, vi, afterEach } from 'vitest'
import { isSecondTap, spotOf } from './doubleTap'

afterEach(() => vi.unstubAllGlobals())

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

  describe('given where the first tap was', () => {
    const at = (clientX, clientY, more) => ({ detail: 1, timeStamp: 1100, clientX, clientY, ...more })
    const first = spotOf(at(100, 200))

    it('is true only within 32 px of it, in any direction', () => {
      expect(isSecondTap(at(100, 200), 1000, first)).toBe(true)
      expect(isSecondTap(at(132, 200), 1000, first)).toBe(true)
      expect(isSecondTap(at(100, 168), 1000, first)).toBe(true)
      expect(isSecondTap(at(133, 200), 1000, first)).toBe(false)
      expect(isSecondTap(at(100, 167), 1000, first)).toBe(false)
      expect(isSecondTap(at(125, 225), 1000, first)).toBe(false) // 35 px, corner to corner
    })

    it('still goes by the time, and never by a key', () => {
      expect(isSecondTap(at(100, 200, { timeStamp: 1500 }), 1000, first)).toBe(false)
      expect(isSecondTap(at(100, 200, { detail: 0 }), 1000, first)).toBe(false)
    })

    it('follows the finger, not the page, when the keyboard closing pans it', () => {
      vi.stubGlobal('visualViewport', { offsetLeft: 0, offsetTop: 180 })
      const typing = spotOf(at(100, 480))
      vi.stubGlobal('visualViewport', { offsetLeft: 0, offsetTop: 0 })
      expect(isSecondTap(at(100, 300), 1000, typing)).toBe(true)
      expect(isSecondTap(at(100, 480), 1000, typing)).toBe(false)
    })

    it('follows it sideways too, on a zoomed page', () => {
      vi.stubGlobal('visualViewport', { offsetLeft: 90, offsetTop: 0 })
      const zoomed = spotOf(at(190, 200))
      vi.stubGlobal('visualViewport', { offsetLeft: 0, offsetTop: 0 })
      expect(isSecondTap(at(100, 200), 1000, zoomed)).toBe(true)
      expect(isSecondTap(at(190, 200), 1000, zoomed)).toBe(false)
    })
  })

  it('is true anywhere on the page when no spot is given', () => {
    expect(isSecondTap({ detail: 1, timeStamp: 1100, clientX: 900, clientY: 900 }, 1000)).toBe(true)
  })
})
