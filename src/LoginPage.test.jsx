// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'

// The sign-in page: Google's button in a normal browser; inside a social
// app's built-in browser, where Google refuses to sign anyone in (403
// disallowed_useragent), a card that gets the player out to a real browser.

const { signInWithOAuth } = vi.hoisted(() => ({ signInWithOAuth: vi.fn(async () => ({ error: null })) }))
vi.mock('./supabase', () => ({ supabase: { auth: { signInWithOAuth } } }))

const { default: LoginPage } = await import('./LoginPage.jsx')

const UA = {
  chromeWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  safariIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  instagramAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240905.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36 Instagram 355.1.0.44.103 Android (34/14; 420dpi; 1080x2205; Google/google; Pixel 8; shiba; shiba; en_US; 658190016)',
  instagramIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 Instagram 393.1.0.36.70 (iPhone15,3; iOS 18_5; en_US; en; scale=3.00; 1290x2796; IABMV/1; 776538208) Safari/604.1',
  androidWebView: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240905.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36',
}
const PAGE = 'https://playstreakle.com/login'

let host, root
async function render(userAgent) {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => {
    root.render(<AuthContext.Provider value={{ user: null, signOut: () => {} }}><LoginPage /></AuthContext.Provider>)
  })
}

beforeEach(() => {
  // An app adds its click ID to the link it opens.
  window.happyDOM.setURL(`${PAGE}?fbclid=IwAR0abc`)
  signInWithOAuth.mockClear()
})
afterEach(() => {
  if (root) { act(() => root.unmount()); host.remove(); root = null }
  delete navigator.userAgent
  delete navigator.clipboard
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const buttons = () => [...host.querySelectorAll('button')]
const button = (text) => buttons().find(b => b.textContent.includes(text))
const link = (text) => [...host.querySelectorAll('a')].find(a => a.textContent.includes(text))
const heading = () => host.querySelector('h2')
const liveRegion = () => host.querySelector('[aria-live="polite"]')
const click = (el) => act(async () => { el.click() })

describe('sign-in page in a normal browser', () => {
  it.each(['chromeWindows', 'chromeAndroid', 'safariIphone'])('offers Google sign-in straight away (%s)', async (browser) => {
    await render(UA[browser])
    expect(button('Continue with Google')).toBeTruthy()
    expect(heading()).toBeNull()
    expect(host.textContent).not.toContain('Open Streakle in your browser')
    expect(host.querySelector('a[href^="intent:"]')).toBeNull()
  })

  it('looks the same in every normal browser', async () => {
    const html = []
    for (const browser of ['chromeWindows', 'chromeAndroid', 'safariIphone']) {
      await render(UA[browser])
      html.push(host.innerHTML)
      act(() => root.unmount()); host.remove(); root = null
    }
    expect(html[1]).toBe(html[0])
    expect(html[2]).toBe(html[0])
  })

  it.each(['chromeWindows', 'instagramIphone'])('asks nothing about ads, which never load here (%s)', async (browser) => {
    await render(UA[browser])
    expect(host.querySelector('.ad-ask')).toBeNull()
    expect(host.textContent).not.toMatch(/Google ads/)
    expect(host.querySelector('footer a').getAttribute('href')).toBe('/privacy')
  })

  it('signs in with Google, back to this site', async () => {
    await render(UA.chromeWindows)
    await click(button('Continue with Google'))
    expect(signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'https://playstreakle.com' } })
  })
})

describe('sign-in page inside an app\'s browser', () => {
  it('says why Google sign-in won\'t work here, naming the app', async () => {
    await render(UA.instagramAndroid)
    expect(heading().textContent).toBe('Open Streakle in your browser')
    expect(host.textContent).toContain('Google doesn\'t allow signing in inside Instagram\'s browser')
    expect(button('Continue with Google')).toBeUndefined()
  })

  it('says "this app" when the app isn\'t known', async () => {
    await render(UA.androidWebView)
    expect(host.textContent).toContain('Google doesn\'t allow signing in inside this app\'s browser')
  })

  it('on Android, links to the same page in the default browser', async () => {
    await render(UA.instagramAndroid)
    const open = link('Open in your browser')
    expect(open.getAttribute('href')).toBe(
      'intent://playstreakle.com/login#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end',
    )
    expect(button('Copy link')).toBeTruthy() // in case the app ignores the intent
  })

  it('on iPhone, explains the app\'s menu instead, with a Copy link button', async () => {
    await render(UA.instagramIphone)
    expect(host.querySelector('a[href^="intent:"]')).toBeNull()
    const steps = host.querySelector('ol')
    expect(steps.textContent).toContain('three-dot menu')
    expect(steps.textContent).toContain('Open in Safari')
    expect(button('Copy link')).toBeTruthy()
  })

  it('copies the page address and announces it, then resets the button', async () => {
    vi.useFakeTimers()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await render(UA.instagramIphone)
    await click(button('Copy link'))
    expect(writeText).toHaveBeenCalledWith(PAGE)
    expect(button('Copied!')).toBeTruthy()
    expect(liveRegion().textContent).toContain('Link copied')
    expect(host.querySelector('textarea')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(2000) })
    expect(button('Copy link')).toBeTruthy()
  })

  it.each([
    ['blocked', () => vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))],
    ['missing', () => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })],
  ])('shows the link selected in a read-only field when the clipboard is %s', async (_, breakClipboard) => {
    breakClipboard()
    await render(UA.instagramAndroid)
    await click(button('Copy link'))
    const field = host.querySelector('textarea')
    expect(field.value).toBe(PAGE)
    expect(field.readOnly).toBe(true)
    expect(host.querySelector(`label[for="${field.id}"]`).textContent).toBe('Copy this link')
    expect(document.activeElement).toBe(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, PAGE.length])
    expect(liveRegion().textContent).toContain('Couldn\'t copy the link')
    expect(button('Copied!')).toBeUndefined()
  })

  it('selects the link again on a second failed copy', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))
    await render(UA.instagramIphone)
    await click(button('Copy link'))
    const field = host.querySelector('textarea')
    act(() => { field.setSelectionRange(0, 0); field.blur() })
    await click(button('Copy link'))
    expect(document.activeElement).toBe(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, PAGE.length])
  })

  it('lets the player keep playing without signing in', async () => {
    await render(UA.instagramIphone)
    expect(host.textContent).toContain('without signing in')
    expect(link('Keep playing').getAttribute('href')).toBe('/')
  })

  it('still lets the player try Google, in case the guess is wrong', async () => {
    await render(UA.instagramAndroid)
    await click(button('Sign in with Google anyway'))
    expect(signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'https://playstreakle.com' } })
    expect(link('Privacy Policy').getAttribute('href')).toBe('/privacy')
  })
})
