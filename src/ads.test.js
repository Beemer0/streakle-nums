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
// Its page-long listeners go with it.
let ads, listeners
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const adScripts = () => [...document.querySelectorAll('script[src*="googlesyndication"]')]
const pageIs = (state) => vi.spyOn(document, 'readyState', 'get').mockReturnValue(state)

beforeEach(async () => {
  // The script tag is what's under test; happy-dom never fetches it.
  window.happyDOM.settings.handleDisabledFileLoadingAsSuccess = true
  vi.stubGlobal('localStorage', memoryStorage())
  listeners = []
  const listen = window.addEventListener.bind(window)
  vi.spyOn(window, 'addEventListener').mockImplementation((...args) => { listeners.push(args); listen(...args) })
  vi.resetModules()
  ads = await import('./ads.js')
})
afterEach(() => {
  listeners.forEach(args => window.removeEventListener(...args))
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

  it('turned off when no ads ran here, drops their cookies without a reload', () => {
    // Ads may have run in another tab, or before they were opt-in.
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
    document.cookie = '__gads=1; path=/'
    ads.setAdChoice('no')
    expect(reload).not.toHaveBeenCalled()
    expect(document.cookie).not.toContain('__gads')
  })

  it.each([null, 'no'])('drops ad cookies left from before when a page opens with the choice %s', (stored) => {
    if (stored) localStorage.setItem('streakle-ads', stored)
    document.cookie = '__gpi=1; path=/'
    ads.startAds()
    expect(document.cookie).not.toContain('__gpi')
  })

  describe('turned off somewhere else', () => {
    const inAnotherTab = (choice, key = 'streakle-ads') => {
      if (choice) localStorage.setItem('streakle-ads', choice)
      window.dispatchEvent(new StorageEvent('storage', { key }))
    }
    let reload
    beforeEach(() => {
      reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
      pageIs('complete')
      localStorage.setItem('streakle-ads', 'yes')
      ads.startAds()
      document.cookie = '__gads=1; path=/'
    })

    it('stops the ads here too', () => {
      expect(adScripts()).toHaveLength(1)
      inAnotherTab('no')
      expect(reload).toHaveBeenCalledTimes(1)
      expect(document.cookie).not.toContain('__gads')
    })

    it('stops them when the site\'s storage is cleared', () => {
      vi.stubGlobal('localStorage', memoryStorage())
      inAnotherTab(null, null)
      expect(reload).toHaveBeenCalledTimes(1)
    })

    it('stops them on a page the Back button brings back as it was', () => {
      localStorage.setItem('streakle-ads', 'no')
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }))
      expect(reload).not.toHaveBeenCalled()
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
      expect(reload).toHaveBeenCalledTimes(1)
    })

    it('leaves them alone while the choice is still yes, or another key changed', () => {
      inAnotherTab('yes')
      inAnotherTab(null, 'streakle-hc')
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
      expect(reload).not.toHaveBeenCalled()
      expect(document.cookie).toContain('__gads')
    })
  })
})
