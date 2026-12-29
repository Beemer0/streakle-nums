// A stand-in for the pool's database, for tests that drive the whole page:
// the tables in memory behind supabase-js's calls, with octagon.sql's rules
// that the page depends on (members only, others' picks once the event starts,
// one Lock per event, nothing written to a scratched or started fight, and a
// delete that RLS refuses is an empty answer, not an error).
export const PEOPLE = [
  { user_id: 'u-ana', display_name: 'Ana', avatar_url: null, is_admin: true },
  { user_id: 'u-bo', display_name: 'Bo', avatar_url: null, is_admin: false },
  { user_id: 'u-new', display_name: 'Neo', avatar_url: null, is_admin: false },
]
export const INVITE = 'right-code'

export const db = {}
/** Starts a test: `tables` are the rows, `viewer` the signed-in user's id. */
export function resetPool({ viewer, members = ['u-ana', 'u-bo'], events = [], fights = [], picks = [] }) {
  Object.assign(db, {
    viewer, members,
    tables: { ufc_events: events, fights, fight_picks: picks },
    requests: [],
    // Return a result (or a promise of one, or throw) to answer a request yourself.
    intercept: () => undefined,
  })
}

export const event = (over) => ({ id: 1, name: 'UFC 999', starts_at: '2099-01-01T03:00:00Z', wiki_slug: null, ...over })
export const fight = (over) => ({
  id: 10, event_id: 1, bout_order: 1, fighter_a: 'Topuria', fighter_b: 'Pimblett', weight_class: 'Lightweight',
  rounds: 5, favorite: 'a', scratched: false, winner: null, method: null, end_round: null, ...over,
})
export const pick = (over) => ({
  user_id: 'u-bo', fight_id: 10, event_id: 1, winner: 'a', method: null, round: null, is_lock: false,
  created_at: '2024-01-01T00:00:00Z', ...over,
})

/** The requests a test saw, narrowed: `sent('fight_picks', 'upsert')`. */
export const sent = (table, op) => db.requests.filter(r => r.table === table && (!op || r.op === op))
export const storedPick = (fightId, userId = db.viewer) =>
  db.tables.fight_picks.find(p => p.user_id === userId && p.fight_id === fightId)

const isMember = () => db.members.includes(db.viewer)
const denied = (message) => ({ data: null, error: { message } })
const hasStarted = (eventId) => {
  const starts = db.tables.ufc_events.find(e => e.id === eventId)?.starts_at
  return new Date(starts).getTime() <= Date.now()
}
const matches = (row, filters) => filters.every(([column, value]) => row[column] === value)

function read({ table, filters, order, range }) {
  const visible = (row) => isMember()
    && (table !== 'fight_picks' || row.user_id === db.viewer || hasStarted(row.event_id))
  const rows = db.tables[table].filter(row => visible(row) && matches(row, filters))
  const ordered = [...rows].sort((a, b) => {
    const column = order.find(c => a[c] !== b[c])
    return !column ? 0 : a[column] < b[column] ? -1 : 1
  })
  return { data: range ? ordered.slice(range[0], range[1] + 1) : ordered, error: null }
}

function upsertPick(row) {
  const target = db.tables.fights.find(f => f.id === row.fight_id)
  if (!target || target.scratched || hasStarted(target.event_id)) return denied('new row violates row-level security policy')
  const rest = db.tables.fight_picks.filter(p => !(p.user_id === row.user_id && p.fight_id === row.fight_id))
  if (row.is_lock && rest.some(p => p.user_id === row.user_id && p.event_id === target.event_id && p.is_lock)) {
    return denied('duplicate key value violates unique constraint "one_lock_per_event"')
  }
  const old = storedPick(row.fight_id, row.user_id)
  db.tables.fight_picks = [...rest, { ...row, event_id: target.event_id, created_at: old?.created_at ?? new Date().toISOString() }]
  return { data: null, error: null }
}

let nextId = 1000
const WRITES = {
  upsert: ({ row }) => upsertPick(row),
  insert: ({ table, row }) => {
    const stored = { ...(table === 'fights' ? { scratched: false, winner: null, method: null, end_round: null } : {}), ...row, id: nextId++ }
    db.tables[table] = [...db.tables[table], stored]
    return { data: stored, error: null }
  },
  update: ({ table, row, filters }) => {
    const change = (old) => (matches(old, filters) ? { ...old, ...row } : old)
    const next = db.tables[table].map(change)
    if (table === 'fights' && next.some(f => f.end_round > f.rounds)) {
      return denied('new row for relation "fights" violates check constraint "fights_end_round_within_rounds"')
    }
    db.tables[table] = next
    return { data: null, error: null }
  },
  delete: ({ table, filters }) => {
    const goes = (row) => matches(row, filters) && !(table === 'fight_picks' && hasStarted(row.event_id))
    const gone = db.tables[table].filter(goes)
    db.tables[table] = db.tables[table].filter(row => !goes(row))
    return { data: gone, error: null }
  },
}

async function answer(request) {
  db.requests.push(request)
  const own = await db.intercept(request)
  if (own !== undefined) return own
  return request.op === 'select' ? read(request) : WRITES[request.op](request)
}

// Like supabase-js, a query is sent when it is awaited, not when it is built.
function query(table) {
  const request = { table, op: 'select', filters: [], order: [], range: null }
  const chain = { then: (resolve, reject) => answer(request).then(resolve, reject) }
  const step = (name, record) => { chain[name] = (...args) => { record(...args); return chain } }
  step('select', () => {})
  step('single', () => {})
  step('order', (column) => request.order.push(column))
  step('eq', (column, value) => request.filters.push([column, value]))
  step('range', (from, to) => { request.range = [from, to] })
  for (const op of ['upsert', 'insert', 'update', 'delete']) step(op, (row) => Object.assign(request, { op, row }))
  return chain
}

async function rpc(name, args) {
  const request = { table: name, op: 'rpc', args, filters: [] }
  db.requests.push(request)
  const own = await db.intercept(request)
  if (own !== undefined) return own
  if (name === 'get_pool_members') {
    return { data: isMember() ? PEOPLE.filter(p => db.members.includes(p.user_id)) : [], error: null }
  }
  const ok = args.pool === 'octagon' && args.code === INVITE
  if (ok) db.members = [...db.members, db.viewer]
  return { data: ok, error: null }
}

export const supabase = { from: query, rpc }
