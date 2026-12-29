// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { getAdChoice } from './ads'
import { AdAsk, AdSetting } from './AdChoice'
import { ShellFooter } from './GameShell'

const KEY = 'streakle-ads'
let store, host, root

async function render(ui) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => { root.render(<AuthContext.Provider value={{ user: null }}>{ui}</AuthContext.Provider>) })
}
const ask = () => host.querySelector('.ad-ask')
const button = (label) => [...host.querySelectorAll('button')].find(b => b.textContent === label)
const press = (label) => act(async () => { button(label).click() })

beforeEach(() => {
  store = {}
  vi.stubGlobal('localStorage', { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } })
  window.happyDOM.settings.handleDisabledFileLoadingAsSuccess = true
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  document.querySelectorAll('script[src*="googlesyndication"]').forEach(s => s.remove())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the ad question', () => {
  it('names itself, explains the cookies and offers both answers, in every page\'s footer', async () => {
    await render(<ShellFooter />)
    expect(host.querySelector('footer').contains(ask())).toBe(true)
    expect(document.getElementById(ask().getAttribute('aria-labelledby')).textContent).toBe('Can we show Google ads?')
    expect(ask().textContent).toContain('cookies')
    expect(ask().querySelector('a').getAttribute('href')).toBe('/privacy')
    expect([...ask().querySelectorAll('button')].map(b => b.textContent)).toEqual(['No ads', 'Allow ads'])
    // Enter on a button must not submit a guess in Words or Scramble.
    expect(ask().hasAttribute('data-no-page-shortcuts')).toBe(true)
  })

  it.each([['No ads', 'no', 0], ['Allow ads', 'yes', 1]])('%s is remembered, and the question goes', async (label, choice, scripts) => {
    await render(<ShellFooter />)
    await press(label)
    expect(store[KEY]).toBe(choice)
    expect(ask()).toBeNull()
    expect(document.querySelectorAll('script[src*="googlesyndication"]')).toHaveLength(scripts)
    // Focus stays in the footer instead of being dropped, but on no control:
    // Words and Scramble leave Enter to a focused link.
    expect(document.activeElement).toBe(host.querySelector('footer'))
  })

  it('is not answered by the second tap of a double tap that began in the game', async () => {
    // Picking a match in a grid game closes the list, and the footer jumps up
    // under the finger.
    vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout'] })
    try {
      await render(<><button type="button">A match</button><ShellFooter /></>)
      const tap = (label) => act(async () => {
        button(label).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        button(label).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      })
      await tap('A match')
      vi.advanceTimersByTime(250)
      await tap('Allow ads')
      expect(store[KEY]).toBeUndefined()
      expect(ask()).not.toBeNull()

      vi.advanceTimersByTime(600)
      await tap('Allow ads')
      expect(store[KEY]).toBe('yes')
    } finally { vi.useRealTimers() }
  })

  it('takes no answer from a quick tap even when the first was far away: consent is never hurried', async () => {
    await render(<><button type="button">A match</button><ShellFooter /></>)
    const tap = (label, spot) => act(async () => {
      button(label).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, ...spot }))
      button(label).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, ...spot }))
    })
    await tap('A match', { clientX: 20, clientY: 20 })
    await tap('Allow ads', { clientX: 300, clientY: 500 })
    expect(store[KEY]).toBeUndefined()
    expect(ask()).not.toBeNull()
  })

  it.each(['yes', 'no'])('is not asked again after "%s"', async (choice) => {
    store[KEY] = choice
    await render(<ShellFooter />)
    expect(ask()).toBeNull()
  })

  it('watches the page\'s presses only while it is on it', async () => {
    const watching = new Set()
    const { addEventListener, removeEventListener } = window
    vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, ...rest) => {
      if (type === 'pointerdown') watching.add(fn)
      addEventListener.call(window, type, fn, ...rest)
    })
    vi.spyOn(window, 'removeEventListener').mockImplementation((type, fn, ...rest) => {
      if (type === 'pointerdown') watching.delete(fn)
      removeEventListener.call(window, type, fn, ...rest)
    })
    store[KEY] = 'no'
    await render(<ShellFooter />)
    expect(watching.size).toBe(0)

    // The site's storage was cleared in another tab: the question is back.
    store = {}
    await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: null })) })
    expect(ask()).not.toBeNull()
    expect(watching.size).toBe(1)
    await press('No ads')
    expect(watching.size).toBe(0)
  })

  it('has a name of its own when a page holds two', async () => {
    await render(<><AdAsk /><AdAsk isPinned /></>)
    const names = [...host.querySelectorAll('.ad-ask')].map(el => el.getAttribute('aria-labelledby'))
    expect(new Set(names).size).toBe(2)
    for (const id of names) expect(document.getElementById(id).textContent).toBe('Can we show Google ads?')
  })

  it('can be left out of a footer that keeps its link', async () => {
    await render(<ShellFooter showAdAsk={false} />)
    expect(ask()).toBeNull()
    expect(host.querySelector('footer a').getAttribute('href')).toBe('/privacy')
  })

  it('is asked in French when the browser is in French', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-CA')
    await render(<AdAsk />)
    expect(ask().getAttribute('lang')).toBe('fr')
    expect(ask().textContent).toContain('témoins (cookies)')
    await press('Refuser les annonces')
    expect(store[KEY]).toBe('no')
  })
})

describe('the Privacy page switch', () => {
  it('says what the choice is and changes it both ways', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
    await render(<AdSetting lang="en" />)
    const status = () => host.querySelector('[role="status"]').textContent
    expect(status()).toBe("Ads are off: you haven't chosen yet.")
    await press('Allow ads')
    expect([status(), getAdChoice()]).toEqual(['Ads are on: you allowed them.', 'yes'])
    await press('Turn ads off')
    expect([status(), getAdChoice()]).toEqual(['Ads are off: you said no.', 'no'])
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
