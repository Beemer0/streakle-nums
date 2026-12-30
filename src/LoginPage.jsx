import { useState, useEffect, useId, useRef } from 'react'
import { useAuth } from './AuthContext.js'
import { supabase } from './supabase.js'
import { useSeo, PAGE_SEO } from './seo.js'
import { useAnnouncer } from './useAnnouncer.jsx'
import { detectInAppBrowser, browserIntentUrl, pageUrl } from './inAppBrowser.js'
import PageShell from './PageShell.jsx'

const COPIED_MS = 2000

export default function LoginPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)

  useSeo(PAGE_SEO.login)

  useEffect(() => {
    if (user) window.location.href = '/'
  }, [user])

  if (user) return null

  const handleGoogleLogin = async () => {
    setLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    })
    if (error) console.error(error)
    setLoading(false)
  }

  // Google refuses to sign anyone in inside an app's built-in browser, so
  // there the way out to a real browser comes first.
  const inApp = detectInAppBrowser(navigator.userAgent)

  // The top bar has no Sign in link here: this is where it leads.
  return (
    <PageShell title="STREAKLE" subtitle="Start your day with a puzzle" showAccount={false}>
      {inApp ? (
        <OpenInBrowserCard app={inApp.app} os={inApp.os} loading={loading} onTryGoogle={handleGoogleLogin} />
      ) : (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '40px 32px', maxWidth: 340, width: '100%', margin: '40px auto 0', textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>Save your progress</div>
          <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 32 }}>Sign in to track your streaks and unlock the archive</div>
          <button type="button" onClick={handleGoogleLogin} disabled={loading} style={{
            width: '100%', background: '#fff', border: 'none', borderRadius: 8,
            padding: '12px 24px', fontSize: 15, fontWeight: 600, color: 'var(--bg)',
            cursor: loading ? 'default' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
            opacity: loading ? 0.7 : 1,
          }}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
              <path fill="#4285F4" d="M16.51 8H8.98v3h4.3c-.18 1-.74 1.48-1.6 2.04v2.01h2.6a7.8 7.8 0 0 0 2.38-5.88c0-.57-.05-.66-.15-1.18z"/>
              <path fill="#34A853" d="M8.98 17c2.16 0 3.97-.72 5.3-1.94l-2.6-2.01c-.72.48-1.63.77-2.7.77-2.08 0-3.84-1.4-4.47-3.29H1.87v2.08A8 8 0 0 0 8.98 17z"/>
              <path fill="#FBBC05" d="M4.51 10.53c-.16-.48-.25-.99-.25-1.53s.09-1.05.25-1.53V5.39H1.87A8 8 0 0 0 .98 9c0 1.29.31 2.51.89 3.61l2.64-2.08z"/>
              <path fill="#EA4335" d="M8.98 3.58c1.17 0 2.23.4 3.06 1.2l2.3-2.3A8 8 0 0 0 8.98 1a8 8 0 0 0-7.11 4.39l2.64 2.08c.63-1.89 2.39-3.29 4.47-3.29z"/>
            </svg>
            {loading ? 'Signing in...' : 'Continue with Google'}
          </button>
          <PrivacyNote />
        </div>
      )}
    </PageShell>
  )
}

// --muted reads at 4.88:1 on the card. Gold and --muted are only 1.56:1
// apart, so the link carries an underline too, not colour alone.
function PrivacyNote() {
  return (
    <div style={{ marginTop: 24, fontSize: 12, color: 'var(--muted)' }}>
      By signing in you agree to our{' '}
      <a href="/privacy" style={{ color: 'var(--gold)', textDecoration: 'underline', textUnderlineOffset: 2 }}>Privacy Policy</a>
    </div>
  )
}

// The app's own menu button, drawn as a chip (a bare ⋮ in small text reads
// as a colon) and read out by name.
function MenuDots({ glyph }) {
  return (
    <>
      <span aria-hidden="true" style={{ display: 'inline-block', padding: '0 6px', borderRadius: 6, background: 'rgba(var(--ink-rgb),0.1)', color: 'var(--ink)', fontWeight: 700, lineHeight: 1.4 }}>{glyph}</span>
      <span className="sr-only">three-dot</span>
    </>
  )
}

// Both: select() alone leaves the text unselected on iOS.
function selectAll(field) {
  field.focus()
  field.select()
  field.setSelectionRange(0, field.value.length)
}

const action = (isPrimary) => ({
  display: 'block', width: '100%', textAlign: 'center', textDecoration: 'none',
  padding: '12px 16px', borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: 'pointer',
  border: '1px solid var(--gold)',
  background: isPrimary ? 'var(--gold)' : 'transparent',
  color: isPrimary ? 'var(--bg)' : 'var(--gold)',
})
const hint = { fontSize: 13, lineHeight: 1.5, color: 'var(--muted)', margin: '12px 0' }
const goldLink = { color: 'var(--gold)', textDecoration: 'underline', textUnderlineOffset: 2, fontWeight: 600 }

/**
 * The sign-in card inside an app's built-in browser: why Google sign-in
 * won't work there, how to open the page in a real browser (an intent link
 * on Android, the app's menu elsewhere, and Copy link everywhere, in case
 * the app ignores the intent), and that playing needs no account.
 *
 * Google's button stays, demoted to "anyway": the guess comes from the user
 * agent and can be wrong (an app may change its user agent, or a browser
 * may look like an app), and when it's right, trying costs only Google's
 * error page — what everyone got before this card.
 *
 * @param {object} props
 * @param {string | null} props.app - the app's name, when known
 * @param {'android' | 'ios' | 'other'} props.os
 * @param {boolean} props.loading - Google sign-in under way
 * @param {() => void} props.onTryGoogle
 */
function OpenInBrowserCard({ app, os, loading, onTryGoogle }) {
  const [announce, liveRegion] = useAnnouncer()
  // The last copy attempt, { ok }, or null: a new object each time, so the
  // effect below reselects the link after every failed attempt.
  const [copied, setCopied] = useState(null)
  const fieldRef = useRef(null)
  const headingId = useId()
  const fieldId = useId()
  const url = pageUrl(window.location)

  useEffect(() => {
    if (!copied) return
    if (!copied.ok) { selectAll(fieldRef.current); return }
    const id = setTimeout(() => setCopied(null), COPIED_MS)
    return () => clearTimeout(id)
  }, [copied])

  const isAndroid = os === 'android'
  const browser = os === 'ios' ? 'Safari' : 'your browser'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied({ ok: true })
      announce(`Link copied. Paste it into ${browser}.`)
    } catch {
      // App browsers often block the clipboard or lack it: hand over the
      // link selected instead, ready for the phone's own Copy.
      setCopied({ ok: false })
      announce('Couldn\'t copy the link. Copy it from the “Copy this link” box.')
    }
  }

  return (
    <section aria-labelledby={headingId} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '28px 20px', maxWidth: 340, width: '100%', margin: '40px auto 0' }}>
      <h2 id={headingId} style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>Open Streakle in your browser</h2>
      <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--ink-2)', marginBottom: 20 }}>
        Google doesn't allow signing in inside {app ? `${app}'s` : 'this app\'s'} browser. Open this page in {browser} to sign in.
      </p>

      {isAndroid ? (
        <>
          <a href={browserIntentUrl(window.location)} style={action(true)}>Open in your browser</a>
          <p style={hint}>
            Didn't open? Tap the app's <MenuDots glyph="⋮" /> menu and choose “Open in browser”, or copy the link:
          </p>
        </>
      ) : (
        <>
          <ol style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--ink-2)', paddingLeft: 20, display: 'grid', gap: 6 }}>
            <li>Tap the app's <MenuDots glyph="⋯" /> menu or its share button.</li>
            <li>Choose {os === 'ios' ? '“Open in browser”, “Open in Safari” or “Open in external browser”' : '“Open in browser”'}.</li>
          </ol>
          <p style={hint}>Or copy the link and paste it into {browser}:</p>
        </>
      )}

      <button type="button" onClick={handleCopy} style={action(!isAndroid)}>{copied?.ok ? 'Copied!' : 'Copy link'}</button>
      {copied && !copied.ok && (
        <div style={{ marginTop: 12 }}>
          <label htmlFor={fieldId} style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>Copy this link</label>
          {/* 16px, or iOS zooms the page in when the field takes focus. */}
          {/* A textarea, so a narrow phone wraps the address instead of cutting it off. */}
          <textarea
            id={fieldId} ref={fieldRef} readOnly rows={2} value={url}
            onFocus={(e) => selectAll(e.currentTarget)} onClick={(e) => selectAll(e.currentTarget)}
            style={{ display: 'block', width: '100%', fontSize: 16, fontFamily: 'inherit', lineHeight: 1.4, padding: '10px 12px', borderRadius: 8, border: '1px solid var(--muted)', background: 'var(--bg)', color: 'var(--ink)', resize: 'none', overflowWrap: 'anywhere' }}
          />
        </div>
      )}
      {liveRegion}

      <div style={{ borderTop: '1px solid var(--border)', marginTop: 24, paddingTop: 20, fontSize: 14, lineHeight: 1.5, color: 'var(--ink-2)' }}>
        <p>No account needed for the puzzles: you can keep playing here without signing in.</p>
        <a href="/" style={{ ...goldLink, display: 'inline-block', marginTop: 4, padding: '4px 0' }}>Keep playing</a>
      </div>
      <p style={{ marginTop: 16, fontSize: 13, color: 'var(--muted)' }}>
        Already in your browser?{' '}
        <button type="button" onClick={onTryGoogle} disabled={loading} style={{ ...goldLink, background: 'none', border: 'none', padding: '4px 0', fontSize: 13, cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.7 : 1 }}>
          {loading ? 'Signing in...' : 'Sign in with Google anyway'}
        </button>
      </p>
      <PrivacyNote />
    </section>
  )
}
