// Google ads, only with the visitor's consent (Quebec's Law 25 and the GDPR
// both want it before ad cookies). Nothing from Google's ad servers loads
// until they allow ads, and then only once the page itself has loaded.
// index.html carries the publisher's ID as a <meta>, never the script.
export const ADS_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3642744294532109'
const CHOICE_KEY = 'streakle-ads'
const CHANGED = 'streakle:ad-choice'
// The first-party cookies Google's script sets on this site. Its cookies on
// its own domains are out of our reach.
const AD_COOKIES = ['__gads', '__gpi', '__eoi']

// The choice when storage is blocked: good for this page view only.
let unsaved = null

/** @returns {'yes' | 'no' | null} null until the visitor has chosen */
export function getAdChoice() {
  try {
    const saved = localStorage.getItem(CHOICE_KEY)
    if (saved === 'yes' || saved === 'no') return saved
  } catch { /* storage blocked: fall back to this page view's choice */ }
  return unsaved
}

/**
 * Records the choice and acts on it: 'yes' loads the ads, 'no' stops them.
 *
 * @param {'yes' | 'no'} choice
 */
export function setAdChoice(choice) {
  try {
    localStorage.setItem(CHOICE_KEY, choice)
    unsaved = null
  } catch {
    unsaved = choice
  }
  window.dispatchEvent(new Event(CHANGED))
  if (choice === 'yes') loadAds()
  else stopAds()
}

const isChoiceEvent = (e) => e.key === CHOICE_KEY || e.key === null // null: all of storage was cleared

/** For useSyncExternalStore: hears a choice made here or in another tab. */
export function subscribeAdChoice(onChange) {
  const onStorage = (e) => { if (isChoiceEvent(e)) onChange() }
  window.addEventListener(CHANGED, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/**
 * Called once, as the page starts: loads the ads if they are allowed, and
 * stops them if they are turned off elsewhere (another tab, or a later page
 * before the Back button brings this one back just as it was).
 */
export function startAds() {
  window.addEventListener('storage', (e) => { if (isChoiceEvent(e)) stopUnlessAllowed() })
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    window.dispatchEvent(new Event(CHANGED))
    stopUnlessAllowed()
  })
  // Without a yes, no ad cookie may stay, whichever visit left it.
  if (getAdChoice() === 'yes') loadAds()
  else dropAdCookies()
}

const stopUnlessAllowed = () => { if (getAdChoice() !== 'yes') stopAds() }

// A running ad script can't be taken back out, so the page is reloaded.
function stopAds() {
  dropAdCookies()
  if (adScript()) window.location.reload()
}

// After the page's own load event.
function loadAds() {
  if (document.readyState === 'complete') addAdScript()
  else window.addEventListener('load', addAdScript, { once: true })
}

const adScript = () => document.querySelector(`script[src="${ADS_SRC}"]`)

function addAdScript() {
  if (getAdChoice() !== 'yes' || adScript()) return
  const script = document.createElement('script')
  script.src = ADS_SRC
  script.async = true
  script.crossOrigin = 'anonymous'
  document.head.appendChild(script)
}

function dropAdCookies() {
  const site = window.location.hostname.replace(/^www\./, '')
  for (const name of AD_COOKIES) {
    const expired = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`
    document.cookie = expired
    document.cookie = `${expired}; domain=${site}`
  }
}
