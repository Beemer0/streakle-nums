// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from 'vitest'

// What the site needs from the real Supabase client, with the network stubbed:
// an update that changes any of it would break sign-in or sign-out unnoticed.
const URL_BASE = 'https://example.supabase.co'
const KEY = 'sb-example-auth-token'
const ORIGIN = 'https://playstreakle.com'

const storage = new Map()
vi.stubGlobal('localStorage', {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => { storage.set(k, String(v)) },
  removeItem: (k) => { storage.delete(k) },
})
const request = vi.fn()
vi.stubGlobal('fetch', request)

// One client for the file, as a page has: it reads storage afresh each time.
vi.stubEnv('VITE_SUPABASE_URL', URL_BASE)
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_test')
const { supabase } = await import('./supabase.js')
vi.unstubAllEnvs()

beforeEach(() => {
  storage.clear()
  request.mockReset().mockRejectedValue(new TypeError('Failed to fetch'))
})
afterAll(() => supabase.auth.stopAutoRefresh())

describe('signing in', () => {
  // Supabase only returns to an address on its allowlist, so nothing may be
  // added to ours.
  it('asks to come back to exactly the address the site gives, by PKCE', async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: ORIGIN, skipBrowserRedirect: true },
    })
    expect(error).toBeNull()
    const asked = new URL(data.url)
    expect(asked.origin + asked.pathname).toBe(`${URL_BASE}/auth/v1/authorize`)
    expect(asked.searchParams.get('redirect_to')).toBe(ORIGIN)
    expect(asked.searchParams.get('code_challenge_method')).toBe('s256')
  })
})

const HOUR = 3600
const session = (secondsLeft = HOUR) => ({
  access_token: 'AT', refresh_token: 'RT', token_type: 'bearer', expires_in: HOUR,
  expires_at: Math.floor(Date.now() / 1000) + secondsLeft, user: { id: 'u-1' },
})
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// The client keeps trying to refresh for about 25 s, then gives up on it for a
// minute, and meanwhile sends the player's requests as a guest's.
describe('while an expired session can not be refreshed', () => {
  const sentTo = (path) => request.mock.calls.filter(([url]) => String(url).includes(path))
  const later = (promise) => {
    const settled = promise.then(r => r)
    return vi.advanceTimersByTimeAsync(60_000).then(() => settled)
  }
  let refresh
  beforeEach(() => {
    vi.useFakeTimers()
    refresh = async () => { throw new TypeError('Failed to fetch') }
    request.mockImplementation(async (url) => (String(url).includes('/auth/v1/') ? refresh() : answer(200, [])))
  })
  afterEach(() => { vi.useRealTimers() })

  // A guest may read no results, which is an empty answer and not an error: a
  // streak would show as 0.
  it('fails a read, instead of making it as a guest', async () => {
    storage.set(KEY, JSON.stringify(session(-HOUR)))
    const { data, error } = await later(supabase.from('game_results').select('puzzle_date'))
    expect(data).toBeNull()
    expect(error.message).toBe("Your sign-in couldn't be refreshed")
    expect(sentTo('/rest/v1/')).toEqual([])
  })

  it('reads as the player again once a refresh works', async () => {
    storage.set(KEY, JSON.stringify(session(-HOUR)))
    await later(supabase.from('game_results').select('puzzle_date'))
    refresh = async () => answer(200, { ...session(), access_token: 'AT2', refresh_token: 'RT2' })
    await vi.advanceTimersByTimeAsync(60_000)
    const { data } = await later(supabase.from('game_results').select('puzzle_date'))
    expect(data).toEqual([])
    expect(new Headers(sentTo('/rest/v1/')[0][1].headers).get('Authorization')).toBe('Bearer AT2')
  })

  it("leaves a real guest's requests alone", async () => {
    const { data } = await later(supabase.from('game_results').select('puzzle_date'))
    expect(data).toEqual([])
    expect(sentTo('/auth/v1/')).toEqual([])
  })
})

describe('signing out', () => {
  beforeEach(async () => {
    storage.set(KEY, JSON.stringify(session()))
    expect((await supabase.auth.getSession()).data.session?.user.id).toBe('u-1')
  })

  // AuthProvider then leaves the player signed in and the menu says so. (From
  // 2.110.2 to 2.118 the client forgot the session here.)
  it.each([
    ['the server fails', () => request.mockResolvedValue(answer(500, { message: 'down' }))],
    ['the request never gets there', () => {}],
  ])('reports it and keeps the session when %s', async (_, arrange) => {
    arrange()
    const { error } = await supabase.auth.signOut()
    expect(error).not.toBeNull()
    expect(storage.has(KEY)).toBe(true)
  })

  it('leaves nothing behind when it works, or the session was already gone', async () => {
    storage.set(`${KEY}-code-verifier`, '"left by a sign-in never finished"')
    request.mockResolvedValue(answer(403, { code: 'session_not_found', message: 'gone' }))
    const { error } = await supabase.auth.signOut()
    expect(error).toBeNull()
    expect([...storage.keys()]).toEqual([])
  })
})
