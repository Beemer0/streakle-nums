// @vitest-environment happy-dom
import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'

const { events, calls, sendPendingResults, getSession, signOut, rpc } = vi.hoisted(() => ({
  events: [],
  calls: [],
  sendPendingResults: vi.fn(async (id) => { calls.push(`send:${id}`) }),
  getSession: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock('./saveResult', () => ({ sendPendingResults }))
vi.mock('./supabase', () => {
  const profiles = {
    select: () => profiles,
    eq: () => profiles,
    single: async () => { calls.push('profile:read'); return { data: null } },
    insert: async () => { calls.push('profile:create'); return { error: null } },
  }
  return {
    supabase: {
      auth: {
        getSession,
        onAuthStateChange: (cb) => { events.push(cb); return { data: { subscription: { unsubscribe() {} } } } },
        signOut,
      },
      from: () => profiles,
      rpc,
    },
  }
})

vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')

// Node 25's own (method-less, without --localstorage-file) localStorage
// shadows happy-dom's; the session check needs a working one.
function memoryStorage() {
  const data = new Map()
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)) },
    clear: () => { data.clear() },
  }
}
vi.stubGlobal('localStorage', memoryStorage())

const { AuthProvider } = await import('./AuthProvider.jsx')
const { useAuth } = await import('./AuthContext.js')
const { usePoolMemberships } = await import('./usePoolMemberships.js')
const SESSION_KEY = 'sb-example-auth-token'

let auth // the context value, for calling signOut from a test
function Probe() {
  const value = useAuth()
  useEffect(() => { auth = value })
  const { user, loading } = value
  return <p>{loading ? 'loading' : user?.id ?? 'guest'}</p>
}

let host, root
const mount = () => act(async () => { root.render(<AuthProvider><Probe /></AuthProvider>) })

beforeEach(() => {
  events.length = 0
  calls.length = 0
  sendPendingResults.mockClear()
  getSession.mockReset().mockResolvedValue({ data: { session: null } })
  signOut.mockReset().mockResolvedValue({ error: null })
  localStorage.clear()
  host = document.createElement('div')
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()) })

const fire = (session) => act(async () => {
  events.forEach(cb => cb('SIGNED_IN', session))
  await new Promise(r => setTimeout(r, 10))
})

// The database creates the profile with the account (supabase/core.sql), and
// players can't write it: the client only sends what is waiting.
it("sends the user's waiting results on sign-in, and never touches their profile", async () => {
  await mount()
  await vi.waitFor(() => expect(events).toHaveLength(1))
  await fire({ user: { id: 'u-1', email: 'a@b.c', user_metadata: {} } })
  expect(calls).toEqual(['send:u-1'])
})

it('logs a sender that fails to load, and sends what is waiting on the next auth event', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await mount()
  await vi.waitFor(() => expect(events).toHaveLength(1))
  // Offline, or a deploy replaced the chunk: the import rejects.
  const failed = new Error('Failed to fetch dynamically imported module')
  vi.doMock('./saveResult', () => { throw failed })
  vi.resetModules()
  await fire({ user: { id: 'u-1' } })
  await vi.waitFor(() => expect(log).toHaveBeenCalledWith('Error sending waiting results:', expect.any(Error)))
  expect(calls).toEqual([])

  vi.doMock('./saveResult', () => ({ sendPendingResults }))
  vi.resetModules()
  await fire({ user: { id: 'u-1' } })
  await vi.waitFor(() => expect(calls).toEqual(['send:u-1']))
  expect(log).toHaveBeenCalledTimes(1)
  log.mockRestore()
})

it('sends nothing without a signed-in user', async () => {
  await mount()
  await vi.waitFor(() => expect(events).toHaveLength(1))
  await fire(null)
  expect(calls).toEqual([])
})

it("renders a guest's page without waiting for Supabase", async () => {
  getSession.mockReturnValue(new Promise(() => {}))
  await mount()
  expect(host.textContent).toBe('guest')
})

it('holds a page with a stored session until Supabase has read it', async () => {
  let resolve
  getSession.mockReturnValue(new Promise(r => { resolve = r }))
  localStorage.setItem(SESSION_KEY, '{}')
  await mount()
  expect(host.textContent).toBe('loading')
  await vi.waitFor(() => expect(getSession).toHaveBeenCalled())
  await act(async () => resolve({ data: { session: { user: { id: 'u-1' } } } }))
  expect(host.textContent).toBe('u-1')
})

// A failing server keeps Supabase trying for about 25 s, and one that never
// answers for good; the games need neither.
it('stops holding the page after 5 s, and signs the player in when the session comes', async () => {
  vi.useFakeTimers()
  try {
    let resolve
    getSession.mockReturnValue(new Promise(r => { resolve = r }))
    localStorage.setItem(SESSION_KEY, '{}')
    await mount()
    await act(async () => { await vi.advanceTimersByTimeAsync(4900) })
    expect(host.textContent).toBe('loading')
    await act(async () => { await vi.advanceTimersByTimeAsync(200) })
    expect(host.textContent).toBe('guest')
    await act(async () => resolve({ data: { session: { user: { id: 'u-1' } } } }))
    expect(host.textContent).toBe('u-1')
  } finally {
    vi.useRealTimers()
  }
})

it('lets the page render when reading a stored session fails', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  getSession.mockRejectedValue(new Error('lock timeout'))
  localStorage.setItem(SESSION_KEY, '{}')
  await mount()
  await vi.waitFor(() => expect(host.textContent).toBe('guest'))
  expect(log).toHaveBeenCalledWith('Error reading session:', expect.any(Error))
  log.mockRestore()
})

const signedIn = async () => {
  await mount()
  await vi.waitFor(() => expect(events).toHaveLength(1))
  await fire({ user: { id: 'u-1', email: 'a@b.c', user_metadata: {} } })
  expect(host.textContent).toBe('u-1')
}
const callSignOut = async () => {
  let result
  await act(async () => { result = await auth.signOut() })
  return result
}

it('signs the player out', async () => {
  await signedIn()
  expect(await callSignOut()).toBe(true)
  expect(host.textContent).toBe('guest')
})

it('keeps the player signed in when the logout request fails, as the session stays stored', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  signOut.mockResolvedValue({ error: new Error('Failed to fetch') })
  await signedIn()
  expect(await callSignOut()).toBe(false)
  expect(host.textContent).toBe('u-1')

  signOut.mockRejectedValue(new Error('chunk failed to load'))
  expect(await callSignOut()).toBe(false)
  expect(host.textContent).toBe('u-1')
  vi.mocked(console.error).mockRestore()
})

// ── The pools the account menu knows about ──
const pools = { current: null }
function PoolsProbe() {
  const { poolIds } = usePoolMemberships()
  useEffect(() => { pools.current = poolIds })
  return null
}
const mountWithPools = () => act(async () => { root.render(<AuthProvider><Probe /><PoolsProbe /></AuthProvider>) })
const signInAs = (id) => fire({ user: { id, email: `${id}@b.c`, user_metadata: {} } })
const asMemberOf = (...ids) => rpc.mockImplementation(async (_, { pool }) => ({ data: ids.includes(pool), error: null }))

it("forgets the player's pools once they are signed out, without looking them up again", async () => {
  asMemberOf('octagon')
  await mountWithPools()
  await vi.waitFor(() => expect(events).toHaveLength(1))
  await signInAs('u-1')
  await vi.waitFor(() => expect(pools.current).toEqual(['octagon']))

  rpc.mockClear()
  expect(await callSignOut()).toBe(true)
  expect(pools.current).toEqual([])
  expect(rpc).not.toHaveBeenCalled() // nobody is signed in to ask for

  // Signed in again on the same page, they are asked about afresh: the
  // answer kept from before (a member) is gone.
  asMemberOf()
  await signInAs('u-1')
  await vi.waitFor(() => expect(pools.current).toEqual([]))
  expect(rpc).toHaveBeenCalled()
})

it("keeps the player's pools when the sign-out fails", async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  asMemberOf('octagon')
  await mountWithPools()
  await vi.waitFor(() => expect(events).toHaveLength(1))
  await signInAs('u-2')
  await vi.waitFor(() => expect(pools.current).toEqual(['octagon']))

  rpc.mockClear()
  signOut.mockResolvedValue({ error: new Error('Failed to fetch') })
  expect(await callSignOut()).toBe(false)
  expect(pools.current).toEqual(['octagon'])
  // The lookup is still shared: another mounted caller asks nothing.
  await act(async () => { root.render(<AuthProvider><Probe /><PoolsProbe /><PoolsProbe key="late" /></AuthProvider>) })
  expect(rpc).not.toHaveBeenCalled()
  log.mockRestore()
})
