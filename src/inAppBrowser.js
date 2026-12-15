// Social apps open links in their own built-in browser (a WebView), where
// Google refuses to sign anyone in ("403 disallowed_useragent"). These spot
// one from its user agent, so the sign-in page can show the way out first.
//
// Apps whose built-in browser is the system browser underneath
// (SFSafariViewController on iOS, Chrome Custom Tabs on Android — X/Twitter,
// Gmail, Slack, Discord) send that browser's own user agent, and Google signs
// people in there, so nothing here matches them. There's no catch-all for
// iOS WebViews: an iOS home-screen web app's user agent lacks Safari's token
// just as theirs does, and sign-in works there. Only the apps named below.

// The first match names the app. Messenger's user agents carry Facebook's
// tokens too, so it goes first; Threads' ("Barcelona" is its code name) may
// carry Instagram's.
const APPS = [
  ['Messenger', /\bFBAN\/Messenger|\bFB_IAB\/(?:MESSENGER|Orca-Android)|\bMetaIAB Messenger/],
  ['Threads', /\bBarcelona\b/],
  ['Instagram', /\bInstagram\b/],
  // Current Android builds dropped "; wv)", so the token is all there is.
  ['Facebook', /\bFB(?:AN|AV|_IAB)\/|\bMetaIAB\b/],
  ['TikTok', /\bmusical_ly|\btrill_|\bTikTok\b|\bBytedanceWebview\/|\bAppName\/ultralite/],
  // On Android its token follows "Safari/537.36" with no space between.
  ['Snapchat', /Snapchat\//],
  ['LinkedIn', /\bLinkedInApp\b/],
  ['LINE', /\bLine\/\d/],
  // Not its desktop apps (WindowsWechat, MacWechat): a plain Chromium there.
  ['WeChat', /\bMicroMessenger\/(?!.*\b(?:WindowsWechat|MacWechat)\b)/],
]

// Any other Android WebView (Android 5+ marks it "; wv)"), app unknown. The
// same mark is what Google refuses.
const ANDROID_WEBVIEW = /;\s?wv\)/

/**
 * Whether the page is in an app's built-in browser, and which.
 *
 * @param {string} [userAgent]
 * @returns {{ app: string | null, os: 'android' | 'ios' | 'other' } | null}
 *   null in a real browser; `app` is null when it's a WebView of an app we
 *   don't know by name
 */
export function detectInAppBrowser(userAgent) {
  const ua = userAgent ?? ''
  const named = APPS.find(([, pattern]) => pattern.test(ua))
  if (!named && !ANDROID_WEBVIEW.test(ua)) return null
  const os = /\bAndroid\b/.test(ua) ? 'android' : /\b(?:iPhone|iPad|iPod)\b/.test(ua) ? 'ios' : 'other'
  return { app: named ? named[0] : null, os }
}

/** @param {string} [userAgent] */
export function isInAppBrowser(userAgent) {
  return detectInAppBrowser(userAgent) !== null
}

/**
 * The page's address to hand to another browser: no query or hash, which
 * here only ever hold the click IDs apps add to links they open (fbclid…).
 *
 * @param {{ protocol: string, host: string, pathname: string }} location
 */
export function pageUrl({ protocol, host, pathname }) {
  return `${protocol}//${host}${pathname}`
}

/**
 * An Android intent link that opens the same page in the default browser
 * (no package=, so not Chrome in particular). BROWSABLE keeps it to apps
 * that open web links.
 *
 * @param {{ protocol: string, host: string, pathname: string }} location
 */
export function browserIntentUrl({ protocol, host, pathname }) {
  const scheme = protocol.replace(/:$/, '')
  return `intent://${host}${pathname}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`
}
