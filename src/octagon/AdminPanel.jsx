import { useState } from 'react'
import AdminFight from './AdminFight'
import AssistedGrading from './AssistedGrading'
import FightFields from './FightFields'
import { AdminCard, Field, SmallButton } from './AdminControls'
import { EMPTY_FIGHT, readFightForm } from './fightForm'
import { useAdminWrites } from './useAdminWrites'
import { useConfirmTap } from './useConfirmTap'
import { fmtShort, toLocalInput } from './format'
import { BORDER, INK, MUTED } from './styles'

const EMPTY_EVENT = { name: '', when: '', slug: '' }

function EventBuilder({ events, writes, onCreated, askingKey, confirmTap, showFlash }) {
  const [form, setForm] = useState(EMPTY_EVENT)
  const [editing, setEditing] = useState(null) // the event being edited
  const set = (patch) => setForm(f => ({ ...f, ...patch }))
  const edit = (ev) => {
    setEditing(ev)
    setForm(ev ? { name: ev.name, when: toLocalInput(ev.starts_at), slug: ev.wiki_slug ?? '' } : EMPTY_EVENT)
  }

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.when) { showFlash('Event needs a name and a start time'); return }
    const row = { name: form.name.trim(), starts_at: new Date(form.when).toISOString(), wiki_slug: form.slug.trim() || null }
    const saved = await (editing ? writes.updateEvent(editing, row) : writes.createEvent(row))
    if (!saved) return
    if (!editing) onCreated(saved)
    edit(null)
  }

  return (
    <AdminCard title={editing ? 'Edit event' : 'New event'}>
      <Field label="Event name" placeholder="Event name — e.g. UFC 324: Topuria vs Pimblett" value={form.name} onChange={name => set({ name })} />
      <Field label="Event start time" type="datetime-local" value={form.when} onChange={when => set({ when })} />
      <Field label="Wikipedia slug" placeholder="Wikipedia slug for auto-grading — e.g. UFC_324" value={form.slug} onChange={slug => set({ slug })} />
      <div style={{ display: 'flex', gap: 6 }}>
        <SmallButton isPrimary onClick={handleSubmit}>{editing ? 'Save changes' : 'Create event'}</SmallButton>
        {editing && <SmallButton onClick={() => edit(null)}>Cancel</SmallButton>}
      </div>
      {events.length > 0 && (
        <div style={{ marginTop: 12, borderTop: `1px solid ${BORDER}`, paddingTop: 8 }}>
          {events.map(ev => {
            const deleteKey = `event-${ev.id}`
            const isAsking = askingKey === deleteKey
            return (
              <div key={ev.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: 13 }}>
                <span style={{ flex: 1, minWidth: 0, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ev.name} <span style={{ color: MUTED, fontSize: 11 }}>· {fmtShort(ev.starts_at)}</span>
                </span>
                <SmallButton label={`Edit ${ev.name}`} onClick={() => edit(ev)}>Edit</SmallButton>
                <SmallButton isDanger label={`${isAsking ? 'Sure? ' : ''}Delete ${ev.name}`} onClick={() => confirmTap(deleteKey, () => writes.deleteEvent(ev))}>
                  {isAsking ? 'Sure?' : '✕'}
                </SmallButton>
              </div>
            )
          })}
        </div>
      )}
    </AdminCard>
  )
}

function FightBuilder({ event, onAdd, showFlash }) {
  const [form, setForm] = useState(EMPTY_FIGHT)
  const handleAdd = async () => {
    const { fields, error } = readFightForm(form)
    if (error) { showFlash(error); return }
    if (await onAdd(event, fields)) setForm(EMPTY_FIGHT)
  }
  return (
    <AdminCard title={`Add fight · ${event.name}`}>
      <FightFields form={form} onChange={setForm} />
      <SmallButton isPrimary onClick={handleAdd}>Add fight</SmallButton>
    </AdminCard>
  )
}

// The admin's tab: events, and the shown event's card and grading. `pool` is
// usePool's; `onSelect(eventId)` shows an event until another is picked.
export default function AdminPanel({ pool, event, fights, hasStarted, onSelect, showFlash }) {
  // A write can change which event is the default (the last grade does), and
  // the one being worked on must not go from under the admin's finger.
  const keepShown = () => { if (event) onSelect(event.id) }
  const writes = useAdminWrites({ ...pool, onWrite: keepShown, showFlash })
  const confirm = useConfirmTap()

  return (
    <div style={{ width: '100%' }}>
      <EventBuilder events={pool.events} writes={writes} onCreated={created => onSelect(created.id)} showFlash={showFlash} {...confirm} />
      {event && (
        <>
          <FightBuilder event={event} onAdd={writes.addFight} showFlash={showFlash} />
          {fights.map(f => (
            <AdminFight key={f.id} fight={f} onUpdate={writes.updateFight} onDelete={writes.deleteFight} showFlash={showFlash} {...confirm} />
          ))}
          <AssistedGrading key={event.id} event={event} fights={fights} hasStarted={hasStarted} onUpdateFight={writes.updateFight} showFlash={showFlash} />
        </>
      )}
    </div>
  )
}
