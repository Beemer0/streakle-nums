import { supabase } from '../supabase'
import { attempt } from './request'
import { byStart } from './events'

/**
 * The admin's writes to events and fights. Each resolves to what it saved
 * (true, or the new row), or to false after a flash saying why not. `onWrite`
 * is called as each one is sent.
 */
export function useAdminWrites({ getPool, changeRows, trackWrite, onWrite, showFlash }) {
  const write = async (what, send) => {
    onWrite()
    const { data, error } = await trackWrite(attempt(send))
    if (error) { showFlash(`${what} failed: ${error.message}`); return false }
    return data ?? true
  }

  const createEvent = async (row) => {
    const created = await write('Create', () => supabase.from('ufc_events').insert(row).select().single())
    if (created) changeRows('events', events => [...events, created].sort(byStart))
    return created
  }

  const updateEvent = async (event, row) => {
    const isSaved = await write('Save', () => supabase.from('ufc_events').update(row).eq('id', event.id))
    if (isSaved) changeRows('events', events => events.map(e => (e.id === event.id ? { ...e, ...row } : e)).sort(byStart))
    return isSaved
  }

  const deleteEvent = async (event) => {
    const isGone = await write('Delete', () => supabase.from('ufc_events').delete().eq('id', event.id))
    if (!isGone) return false
    changeRows('events', events => events.filter(e => e.id !== event.id))
    changeRows('fights', fights => fights.filter(f => f.event_id !== event.id))
    changeRows('picks', picks => picks.filter(p => p.event_id !== event.id))
    return true
  }

  const addFight = async (event, fields) => {
    // Below the last fight, not the number of fights: deletes leave gaps.
    const taken = getPool().fights.filter(f => f.event_id === event.id).map(f => f.bout_order)
    const bout_order = Math.max(0, ...taken) + 1
    const added = await write('Add', () => supabase.from('fights')
      .insert({ event_id: event.id, bout_order, ...fields }).select().single())
    if (added) changeRows('fights', fights => [...fights, added])
    return added
  }

  const updateFight = async (fight, patch) => {
    // The database refuses this too, in words nobody should have to read.
    const { rounds, end_round } = { ...fight, ...patch }
    if (end_round > rounds) {
      showFlash(`A ${rounds}-round fight can't end in round ${end_round} — change the result or the rounds first`)
      return false
    }
    const isSaved = await write('Update', () => supabase.from('fights')
      .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', fight.id))
    if (isSaved) changeRows('fights', fights => fights.map(f => (f.id === fight.id ? { ...f, ...patch } : f)))
    return isSaved
  }

  const deleteFight = async (fight) => {
    const isGone = await write('Delete', () => supabase.from('fights').delete().eq('id', fight.id))
    if (!isGone) return false
    changeRows('fights', fights => fights.filter(f => f.id !== fight.id))
    changeRows('picks', picks => picks.filter(p => p.fight_id !== fight.id))
    return true
  }

  return { createEvent, updateEvent, deleteEvent, addFight, updateFight, deleteFight }
}
