// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'

// Node 25's own (method-less, without --localstorage-file) localStorage
// shadows happy-dom's, so each test brings a plain in-memory one.
const memoryStorage = () => {
  const items = new Map()
  return {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => { items.set(k, String(v)) },
  }
}

// The module remembers a choice storage couldn't keep, so each test loads its own.
let ads
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const adScripts = () => [...document.querySelectorAll('script[src*="googlesyndication"]')]
const pageIs = (state) => vi.spyOn(document, 'readyState', 'get').mockReturnValue(state)

beforeEach(async () => {
  // The script tag is what's under test; happy-dom never fetches it.
  window.happyDOM.settings.handleDisabledFileLoadingAsSuccess = true
  vi.stubGlobal('localStorage', memoryStorage())
  vi.resetModules()
  ads = await import('./ads.js')
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  adScripts().forEach(s => s.remove())
})

describe('ads are opt-in', () => {
  it('index.html loads nothing from Google itself', () => {
    const html = read('../index.html')
    expect(html).not.toMatch(/<script[^>]*googlesyndication/)
    // AdSense still recognises the site as the publisher's own.
    const account = html.match(/<meta name="google-adsense-account" content="(ca-pub-\d+)"/)[1]
    expect(ads.ADS_SRC).toContain(`client=${account}`)
    expect(read('../public/ads.txt')).toContain(account.replace('ca-', ''))
  })

  it.each([null, 'no', 'maybe'])('loads no ads while the stored choice is %s', (stored) => {
    pageIs('complete')
    if (stored) localStorage.setItem('streakle-ads', stored)
    ads.startAds()
    window.dispatchEvent(new Event('load'))
    expect(adScripts()).toEqual([])
  })

  it('waits for the page to finish loading, then adds the script once', () => {
    localStorage.setItem('streakle-ads', 'yes')
    pageIs('interactive')
    ads.startAds()
    expect(adScripts()).toEqual([])
    window.dispatchEvent(new Event('load'))
    window.dispatchEvent(new Event('load'))
    expect(adScripts().map(s => [s.src, s.async, s.crossOrigin])).toEqual([[ads.ADS_SRC, true, 'anonymous']])
  })

  it('does not load them if the visitor says no before the page finishes', () => {
    localStorage.setItem('streakle-ads', 'yes')
    pageIs('interactive')
    ads.startAds()
    ads.setAdChoice('no')
    window.dispatchEvent(new Event('load'))
    expect(adScripts()).toEqual([])
  })

  it('loads them at once when a visitor allows them on a loaded page', () => {
    pageIs('complete')
    ads.setAdChoice('yes')
    ads.setAdChoice('yes')
    expect(adScripts()).toHaveLength(1)
    expect(localStorage.getItem('streakle-ads')).toBe('yes')
  })
})

describe('the choice', () => {
  it('is unset until made, then remembered', () => {
    expect(ads.getAdChoice()).toBe(null)
    ads.setAdChoice('no')
    expect(ads.getAdChoice()).toBe('no')
    expect(localStorage.getItem('streakle-ads')).toBe('no')
  })

  it('holds for this page view when storage is blocked', () => {
    const blocked = () => { throw new Error('blocked') }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(ads.getAdChoice()).toBe(null)
    ads.setAdChoice('no')
    expect(ads.getAdChoice()).toBe('no')
  })

  it('tells its subscribers, for a change here or in another tab', () => {
    const heard = vi.fn()
    const stop = ads.subscribeAdChoice(heard)
    ads.setAdChoice('no')
    expect(heard).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new StorageEvent('storage', { key: 'streakle-ads' }))
    expect(heard).toHaveBeenCalledTimes(2)
    stop()
    ads.setAdChoice('no')
    window.dispatchEvent(new StorageEvent('storage', { key: 'streakle-ads' }))
    expect(heard).toHaveBeenCalledTimes(2)
  })

  it('turned off after ads ran, reloads the page without them and drops their cookies', () => {
    pageIs('complete')
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
    ads.setAdChoice('yes')
    document.cookie = '__gads=1; path=/'
    document.cookie = 'mine=1; path=/'
    ads.setAdChoice('no')
    expect(reload).toHaveBeenCalledTimes(1)
    expect(document.cookie).toBe('mine=1')
  })

  it('turned off when no ads ran, does not reload', () => {
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
    ads.setAdChoice('no')
    expect(reload).not.toHaveBeenCalled()
  })
})
