import { useRef } from 'react'
import { supabase } from '../supabase'
import { attempt } from './request'
import { fightLabel } from './format'

const SAVE_FAILED = 'Could not save — the event may have started'
const isFinish = (method) => method === 'ko' || method === 'sub'

/**
 * The viewer's pick writes (server-checked by RLS: event not started, fight
 * not scratched). Each change shows at once and is saved behind it. Changes to
 * one fight are saved in the order of the taps, so a slow early one never lands
 * on top of a later one; other fights don't wait for it. A save that fails puts
 * back that pick alone, as the server last had it.
 */
export function usePickWrites({ userId, getPool, changeRows, trackWrite, refreshEvent, showFlash }) {
  const queues = useRef(new Map()) // fight id → its last queued job
  // fight id → { saved: the server's pick (null for none), waiting: how many
  // changes to it are still to be saved }. A fight has no entry between changes.
  const unsaved = useRef(new Map())
  const isLockChanging = useRef(false)

  const pickOn = (fightId) =>
    getPool().picks.find(p => p.user_id === userId && p.fight_id === fightId) ?? null

  const showPick = (fightId, pick) => changeRows('picks', rows => {
    const rest = rows.filter(p => !(p.user_id === userId && p.fight_id === fightId))
    return pick ? [...rest, pick] : rest
  })

  // Shows a change (null takes the pick off) that a queued job will save.
  const show = (fight, patch) => {
    const current = pickOn(fight.id)
    const { saved, waiting } = unsaved.current.get(fight.id) ?? { saved: current, waiting: 0 }
    unsaved.current.set(fight.id, { saved, waiting: waiting + 1 })
    showPick(fight.id, patch && {
      user_id: userId, fight_id: fight.id, event_id: fight.event_id,
      method: null, round: null, is_lock: false, created_at: new Date().toISOString(),
      ...current, ...patch,
    })
  }

  const settle = (fight, saved) => {
    const waiting = unsaved.current.get(fight.id).waiting - 1
    if (waiting > 0) unsaved.current.set(fight.id, { saved, waiting })
    else unsaved.current.delete(fight.id)
    return waiting
  }

  // Takes back a change that wasn't saved. With a newer one waiting, only
  // `undo` is applied: that one will save the rest, or roll it all back.
  const giveUp = (fight, undo) => {
    const { saved } = unsaved.current.get(fight.id)
    const waiting = settle(fight, saved)
    const current = pickOn(fight.id)
    if (waiting === 0) showPick(fight.id, saved)
    else if (undo && current) showPick(fight.id, { ...current, ...undo })
  }

  const send = async (fight, pick) => {
    if (pick) {
      const { user_id, fight_id, winner, method, round, is_lock } = pick
      const { error } = await attempt(() => supabase.from('fight_picks')
        .upsert({ user_id, fight_id, winner, method, round, is_lock }, { onConflict: 'user_id,fight_id' }))
      return !error
    }
    // RLS skips a row it won't delete without an error: ask which rows went.
    const { data, error } = await attempt(() => supabase.from('fight_picks').delete()
      .eq('user_id', userId).eq('fight_id', fight.id).select('fight_id'))
    return !error && data?.length > 0
  }

  // Saves the pick as it is on screen by now. Resolves to whether the server
  // has it.
  const save = async (fight, undo) => {
    const pick = pickOn(fight.id)
    if (pick !== unsaved.current.get(fight.id).saved && !(await send(fight, pick))) {
      giveUp(fight, undo)
      return false
    }
    settle(fight, pick)
    return true
  }

  // Runs `job` after whatever is queued for these fights of one event. It
  // resolves to whether everything was saved, and so does this. A failure often
  // means the page is behind (a fight scratched since, the event started), so
  // the event is read again.
  const enqueue = async (fights, job) => {
    const run = Promise.all(fights.map(f => queues.current.get(f.id))).then(job)
    for (const f of fights) queues.current.set(f.id, run)
    const isSaved = await trackWrite(run)
    if (!isSaved) refreshEvent(fights[0].event_id)
    return isSaved
  }

  const change = (fight, patch) => {
    show(fight, patch)
    return enqueue([fight], async () => {
      const isSaved = await save(fight)
      if (!isSaved && !unsaved.current.has(fight.id)) showFlash(SAVE_FAILED)
      return isSaved
    })
  }

  const pickWinner = (fight, side) => {
    if (pickOn(fight.id)?.winner !== side) change(fight, { winner: side })
  }

  const pickMethod = (fight, method) => {
    const mine = pickOn(fight.id)
    if (!mine) return
    const next = mine.method === method ? null : method
    // Round only makes sense on a finish — clear it alongside dec/none.
    change(fight, { method: next, round: isFinish(next) ? mine.round : null })
  }

  const pickRound = (fight, round) => {
    const mine = pickOn(fight.id)
    if (mine) change(fight, { round: mine.round === round ? null : round })
  }

  // One Lock change at a time: a tap during one is ignored.
  const changeLock = async (run) => {
    if (isLockChanging.current) return false
    isLockChanging.current = true
    try {
      return await run()
    } finally {
      isLockChanging.current = false
    }
  }

  // The database allows one Lock an event, so the old one comes off first.
  // Its pick on a scratched fight is void and can't be updated, only deleted.
  const moveLock = (fight, from) => {
    const stays = `Could not move your Lock — it's still on ${fightLabel(from)}`
    const isGone = 'Could not move your Lock, and it came off the old fight — set it again'
    show(from, from.scratched ? null : { is_lock: false })
    show(fight, { is_lock: true })
    return enqueue([fight, from], async () => {
      if (!(await save(from, { is_lock: true }))) {
        giveUp(fight, { is_lock: false })
        showFlash(stays)
        return false
      }
      if (await save(fight, { is_lock: false })) return true
      if (from.scratched) { showFlash(isGone); return false }
      show(from, { is_lock: true })
      showFlash(await save(from, { is_lock: false }) ? stays : isGone)
      return false
    })
  }

  const toggleLock = (fight) => changeLock(async () => {
    const mine = pickOn(fight.id)
    if (!mine) return false
    const { picks, fights } = getPool()
    const old = picks.find(p => p.user_id === userId && p.event_id === fight.event_id && p.is_lock)
    const from = old && old !== mine && fights.find(f => f.id === old.fight_id)
    return from ? moveLock(fight, from) : change(fight, { is_lock: !mine.is_lock })
  })

  // Takes a Lock back from a scratched fight without locking another. Resolves
  // to whether it came off.
  const freeLock = (fight) => changeLock(() => {
    show(fight, null)
    return enqueue([fight], async () => {
      const isFreed = await save(fight)
      if (!isFreed) showFlash('Could not free your Lock — the event may have started')
      return isFreed
    })
  })

  return { pickWinner, pickMethod, pickRound, toggleLock, freeLock }
}
