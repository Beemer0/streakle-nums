import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../supabase'
import { fetchAllRows } from '../pagedFetch'
import { refreshPoolMemberships } from '../usePoolMemberships'
import { attempt } from './request'
import { liveEvent, startTime } from './events'
import { useShownSince } from './useClock'

const POOL_ID = 'octagon'
const POLL_MS = 60000
const NOT_LOADED = { status: 'loading', roster: [], events: [], fights: [], picks: [] }

const readPicks = (makeQuery) => fetchAllRows(makeQuery, ['user_id', 'fight_id'])

// Every read's rows, or a throw if any of them failed.
async function rowsOf(reads) {
  const answers = await Promise.all(reads)
  const failed = answers.find(a => a.error || !Array.isArray(a.data))
  if (failed) throw failed.error ?? new Error('A read came back without rows')
  return answers.map(a => a.data)
}

// Non-members get empty sets from RLS — harmless.
async function readPool() {
  const [roster, events, fights, picks] = await rowsOf([
    supabase.rpc('get_pool_members', { pool: POOL_ID }),
    supabase.from('ufc_events').select('*').order('starts_at'),
    supabase.from('fights').select('*').order('bout_order'),
    readPicks(() => supabase.from('fight_picks').select('*')),
  ])
  return { roster, events, fights, picks }
}

async function readEvent(eventId) {
  const [fights, picks] = await rowsOf([
    supabase.from('fights').select('*').eq('event_id', eventId).order('bout_order'),
    readPicks(() => supabase.from('fight_picks').select('*').eq('event_id', eventId)),
  ])
  return { fights, picks }
}

const replaceEvent = (rows, eventId, fresh) => [...rows.filter(r => r.event_id !== eventId), ...fresh]

/**
 * One member's copy of the pool's rows, kept current. `status` is 'loading',
 * 'failed' (nothing to show) or 'ready'; once ready, a refresh that fails
 * leaves the rows as they are.
 *
 * Changes go through `changeRows(table, rows => rows)`, which sees the newest
 * rows even from a handler created before them, as `getPool()` does; every
 * write goes through `trackWrite(promise)`.
 */
export function usePool(userId, now) {
  const [pool, setPool] = useState(NOT_LOADED)
  const [isRetrying, setIsRetrying] = useState(false)
  const newest = useRef(pool)
  const writes = useRef({ open: 0, begun: 0 })
  const readAt = useRef(0) // when the last read that landed was sent
  const shownSince = useShownSince()

  const isMember = pool.roster.some(r => r.user_id === userId)

  const update = useCallback((change) => {
    newest.current = { ...newest.current, ...change(newest.current) }
    setPool(newest.current)
  }, [])
  const getPool = useCallback(() => newest.current, [])
  const changeRows = useCallback((table, change) => update(p => ({ [table]: change(p[table]) })), [update])

  const trackWrite = useCallback(async (write) => {
    writes.current = { open: writes.current.open + 1, begun: writes.current.begun + 1 }
    try {
      return await write
    } finally {
      writes.current = { ...writes.current, open: writes.current.open - 1 }
    }
  }, [])

  // Lands what `read` brings. A read that overlapped a write may hold rows
  // from before it, and would undo it on screen: it is dropped, and the next
  // refresh catches up. (Nothing can be written before the first read lands.)
  const land = useCallback(async (read, change) => {
    const sentAt = Date.now()
    const { open, begun } = writes.current
    const rows = await read()
    if (open > 0 || writes.current.begun !== begun) return
    readAt.current = sentAt
    update(p => change(p, rows))
  }, [update])

  // Resolves to whether the pool could be read.
  const load = useCallback(async () => {
    try {
      await land(readPool, (_, rows) => ({ ...rows, status: 'ready' }))
      return true
    } catch (error) {
      // Not the same as "not a member": the page offers a retry instead.
      console.error('Error loading the pool:', error)
      update(p => ({ status: p.status === 'ready' ? 'ready' : 'failed' }))
      return false
    }
  }, [land, update])

  const refreshEvent = useCallback(async (eventId) => {
    try {
      await land(() => readEvent(eventId), (p, rows) => ({
        fights: replaceEvent(p.fights, eventId, rows.fights),
        picks: replaceEvent(p.picks, eventId, rows.picks),
      }))
    } catch (error) {
      console.error('Error refreshing the event:', error)
    }
  }, [land])

  useEffect(() => { load() }, [load])

  const retry = async () => {
    if (isRetrying) return
    setIsRetrying(true)
    await load()
    setIsRetrying(false)
  }

  // Results land mid-event as the admin grades, and others' picks appear once
  // RLS opens them at the start, so a live event is re-read every minute. The
  // rest of the time the pool is only re-read when the player comes back to
  // the tab.
  const live = isMember ? liveEvent(pool.events, pool.fights, now) : null
  const liveId = live?.id ?? null
  const liveSince = live ? startTime(live) : 0
  useEffect(() => {
    if (!isMember || shownSince === null) return
    const refresh = () => (liveId === null ? load() : refreshEvent(liveId))
    if (readAt.current < Math.max(liveSince, shownSince)) refresh()
    if (liveId === null) return
    const t = setInterval(refresh, POLL_MS)
    return () => clearInterval(t)
  }, [isMember, liveId, liveSince, shownSince, load, refreshEvent])

  // Resolves to 'joined', 'wrong' (the server refused the code) or 'failed'
  // (nobody checked it).
  const join = async (code) => {
    const { data, error } = await attempt(() => supabase.rpc('join_pool', { pool: POOL_ID, code }))
    if (error) return 'failed'
    if (data !== true) return 'wrong'
    refreshPoolMemberships() // the account menu's Pool History item
    if (!(await load())) update(() => ({ status: 'failed' }))
    return 'joined'
  }

  return { ...pool, isMember, isRetrying, retry, join, getPool, changeRows, trackWrite, refreshEvent }
}
