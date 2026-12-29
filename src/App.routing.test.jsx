// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import { PAGE_SEO, PRERENDERED } from './seo'
import { GAMES } from './games'

// Home reads the player's results; nothing here is signed in.
vi.mock('./saveResult', () => ({ saveResult: vi.fn(), sendPendingResults: vi.fn() }))
vi.mock('./supabase', () => ({ supabase: {} }))

const { default: AppRoutes } = await import('./App.jsx')

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const ROUTE_PATHS = [...read('./App.jsx').matchAll(/<Route path="([^"]+)"/g)].map(m => m[1])
const { rewrites: REWRITES, headers: HEADERS } = JSON.parse(read('../vercel.json'))
// Vercel's sources here are plain regex groups ("/(a|b)"), anchored like Vercel does.
const rewritten = (path) => REWRITES.some(r => new RegExp(`^${r.source}$`).test(path))
// The headers Vercel adds to a path: every matching rule's, a later one winning.
const headersOf = (path) => Object.fromEntries(HEADERS
  .filter(h => new RegExp(`^${h.source}$`).test(path))
  .flatMap(h => h.headers.map(({ key, value }) => [key, value])))
const prerendered = new Set(PRERENDERED.map(key => PAGE_SEO[key].path))

describe('what Vercel serves', () => {
  it('serves every route as a prerendered page or through a rewrite', () => {
    const routes = ROUTE_PATHS.filter(p => p !== '*')
    expect(routes.length).toBeGreaterThan(10)
    // A route that is neither would get a 404 status before the SPA boots
    // (that took /pools, /bracket and /octagon down once).
    expect(routes.filter(p => !prerendered.has(p) && !rewritten(p))).toEqual([])
    // A trailing slash reaches the private pages too.
    expect(routes.filter(p => !prerendered.has(p)).every(p => rewritten(`${p}/`))).toBe(true)
  })

  it('rewrites only those routes, so any other URL gets 404.html with a 404', () => {
    expect(REWRITES.every(r => r.destination === '/')).toBe(true)
    for (const path of ['/no-such-page', '/words/extra', '/index.php', '/ads.txt', '/pools/x']) {
      expect(rewritten(path)).toBe(false)
    }
  })

  it('has a prerendered page for every PRERENDERED key, and a not-found page with no address', () => {
    expect(PRERENDERED.every(key => PAGE_SEO[key]?.path)).toBe(true)
    expect(PAGE_SEO.notFound.path).toBeUndefined()
    expect(PAGE_SEO.notFound.noindex).toBe(true)
  })
})

describe('the headers Vercel sends', () => {
  // The rewrite serves the private pools Home's HTML, canonical link and all;
  // only the header says noindex to a crawler that never runs the page.
  it('keeps every private page out of search engines, and no public one', () => {
    const privatePaths = ROUTE_PATHS.filter(p => p !== '*' && !prerendered.has(p))
    expect(privatePaths.sort()).toEqual(['/bracket', '/octagon', '/pools'])
    for (const path of privatePaths) {
      for (const url of [path, `${path}/`, `${path}/x`]) {
        expect(headersOf(url)['X-Robots-Tag'], url).toBe('noindex, nofollow')
      }
    }
    for (const path of [...prerendered, '/pools-guide', '/words/bracket']) {
      expect(headersOf(path)['X-Robots-Tag'], path).toBeUndefined()
    }
  })

  it('reports, without blocking, anything loaded from outside the hosts the site uses', () => {
    const headers = headersOf('/words')
    expect(headers['Content-Security-Policy']).toBeUndefined()
    const csp = Object.fromEntries(headers['Content-Security-Policy-Report-Only'].split('; ')
      .map(d => d.split(' ')).map(([name, ...sources]) => [name, sources]))
    expect(csp['default-src']).toEqual(["'self'"])
    expect(csp['script-src']).toEqual(expect.arrayContaining(["'self'", 'https://*.googlesyndication.com']))
    // Nothing that would let any script run.
    expect(csp['script-src']).not.toEqual(expect.arrayContaining([expect.stringMatching(/^('unsafe-.*|\*|https?:|data:)$/)]))
    expect(csp['img-src']).toEqual(expect.arrayContaining(
      ['https://a.espncdn.com', 'https://flagcdn.com', 'https://*.googleusercontent.com']))
    expect(csp['connect-src']).toEqual(expect.arrayContaining(["'self'", 'https://*.supabase.co', 'https://en.wikipedia.org']))
    expect(csp['object-src']).toEqual(["'none'"])
    // Google's consent message (EEA, UK, Switzerland), which AdSense brings.
    const consent = 'https://fundingchoicesmessages.google.com'
    for (const name of ['script-src', 'connect-src', 'frame-src']) expect(csp[name], name).toContain(consent)
    expect(csp['frame-src']).toContain('https://*.gstatic.com')
  })

  it('allows fonts from this site only, where all of ours are', () => {
    const csp = headersOf('/')['Content-Security-Policy-Report-Only']
    expect(csp).toContain("; font-src 'self'; ")
    const files = [...read('./fonts.css').matchAll(/url\(([^)]+)\)/g)].map(m => m[1])
    expect(files.length).toBeGreaterThan(0)
    expect(files.filter(f => !f.startsWith('./fonts/'))).toEqual([])
    expect(read('../index.html')).not.toMatch(/fonts\.(googleapis|gstatic)\.com/)
  })
})

describe('an unknown URL', () => {
  let host, root
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    window.history.replaceState(null, '', '/')
  })

  async function renderAt(path) {
    window.history.replaceState(null, '', path)
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    await act(async () => {
      root.render(
        <AuthContext.Provider value={{ user: null, loading: false, signOut: async () => true }}>
          <AppRoutes />
        </AuthContext.Provider>,
      )
    })
  }

  it('shows the not-found page, marked noindex with no canonical link, and links every game', async () => {
    // Load the lazy route first, so it resolves inside renderAt's act(); on a
    // slow machine it otherwise lands after, an update React flags.
    await import('./NotFound.jsx')
    await renderAt('/no-such-page')
    await vi.waitFor(() => expect(host.querySelector('h1')?.textContent).toBe('PAGE NOT FOUND'))
    // useSeo writes the head in an effect, which can run after the h1 shows.
    await vi.waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex'))
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull()
    expect(document.title).toBe(PAGE_SEO.notFound.title)
    const links = [...host.querySelectorAll('a')].map(a => a.getAttribute('href'))
    expect(links).toEqual(expect.arrayContaining(['/', ...GAMES.map(g => g.path)]))
    // It has PageShell's top bar (with Sign in), so no floating banner.
    expect(host.querySelector('.sign-in-banner')).toBeNull()
    expect(host.querySelector('header .gs-signin')).not.toBeNull()
    expect(host.querySelector('.ad-ask')).toBeNull() // nor any ads to ask about
  })

  it('leaves the floating Sign in link, and the pinned ad question, to Home', async () => {
    await renderAt('/')
    await vi.waitFor(() => expect(host.querySelector('.sign-in-banner')).not.toBeNull())
    expect(host.querySelector('.ad-ask-pinned')).not.toBeNull()
  })
})
