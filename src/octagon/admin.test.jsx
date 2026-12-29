// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { db, resetPool, sent, event, fight, pick } from './fixtures/fakePool'
import { renderPage, closePage, text, button, group, field, heard, isPressed, flash, click, type, deferred, settle } from './fixtures/page'

vi.mock('../supabase', async () => ({ supabase: (await import('./fixtures/fakePool')).supabase }))
vi.mock('../usePoolMemberships', () => ({ refreshPoolMemberships: () => {}, usePoolMemberships: () => ({ poolIds: [], error: null }) }))

const { default: Octagon } = await import('../Octagon.jsx')

const STARTED = event({ starts_at: new Date(Date.now() - 3600000).toISOString(), wiki_slug: 'UFC_999' })
const denied = (r) => (['insert', 'update', 'delete'].includes(r.op) ? { data: null, error: { message: 'denied' } } : undefined)
const storedFight = (id = 10) => db.tables.fights.find(f => f.id === id)
const EDIT = 'Edit Topuria vs Pimblett'

async function openAdmin(tables) {
  resetPool({ viewer: 'u-ana', events: [event()], fights: [fight()], ...tables })
  await renderPage(Octagon)
  await click(button('Admin'))
}
afterEach(() => { closePage(); vi.restoreAllMocks() })

describe('events', () => {
  it('are created, shown at once, edited and deleted', async () => {
    await openAdmin({ events: [], fights: [] })
    await click(button('Create event'))
    expect(flash()).toBe('Event needs a name and a start time')

    await type(field('Event name'), '  UFC 1000 ')
    await type(field('Event start time'), '2099-06-01T22:00')
    await click(button('Create event'))
    const [created] = db.tables.ufc_events
    expect(created).toMatchObject({ name: 'UFC 1000', wiki_slug: null, starts_at: new Date('2099-06-01T22:00').toISOString() })
    expect(field('Event name').value).toBe('')
    expect(text()).toContain('Add fight · UFC 1000')

    await click(button('Edit UFC 1000'))
    expect(field('Event start time').value).toBe('2099-06-01T22:00')
    await type(field('Wikipedia slug'), 'UFC_1000')
    await click(button('Save changes'))
    expect(db.tables.ufc_events[0]).toMatchObject({ name: 'UFC 1000', wiki_slug: 'UFC_1000' })
    expect(text()).toContain('New event')

    await click(button('Edit UFC 1000'))
    await click(button('Cancel'))
    expect(field('Event name').value).toBe('')

    await click(button('Delete UFC 1000'))
    expect(db.tables.ufc_events).toHaveLength(1) // the first tap only asks
    await click(button('Sure? Delete UFC 1000'))
    expect(db.tables.ufc_events).toHaveLength(0)
    expect(text()).not.toContain('UFC 1000')
  })

  it('stay in date order, and a refused write says why and changes nothing', async () => {
    await openAdmin({ events: [event(), event({ id: 2, name: 'UFC 1001', starts_at: '2099-08-01T00:00:00Z' })] })
    await type(field('Event name'), 'UFC 1000')
    await type(field('Event start time'), '2099-06-01T22:00')
    db.intercept = denied
    await click(button('Create event'))
    expect(flash()).toBe('Create failed: denied')
    expect(field('Event name').value).toBe('UFC 1000')
    db.intercept = () => undefined
    await click(button('Create event'))
    const chips = [...group('Events').querySelectorAll('button')].map(b => b.textContent.split(' · ')[0])
    expect(chips).toEqual(['UFC 999', 'UFC 1000', 'UFC 1001'])

    db.intercept = denied
    await click(button('Edit UFC 999'))
    await click(button('Save changes'))
    expect(flash()).toBe('Save failed: denied')
    await click(button('Delete UFC 999'))
    await click(button('Sure? Delete UFC 999'))
    expect(flash()).toBe('Delete failed: denied')
    expect(button('Edit UFC 999')).toBeDefined()
  })

  it('forget a delete that isn\'t confirmed', async () => {
    vi.useFakeTimers()
    const pass = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
    const tick = { waitFor: () => pass(1) }
    try {
      resetPool({ viewer: 'u-ana', events: [event()], fights: [fight()] })
      await renderPage(Octagon, tick)
      await click(button('Admin'), tick)
      await click(button('Delete Topuria vs Pimblett'), tick)
      expect(button('Sure? Delete Topuria vs Pimblett')).toBeDefined()
      await pass(4000)
      expect(button('Delete Topuria vs Pimblett')).toBeDefined()
    } finally {
      closePage()
      vi.useRealTimers()
    }
  })
})

describe('fights', () => {
  it('are added at the bottom of the card and deleted with their picks', async () => {
    await openAdmin({ picks: [pick({ user_id: 'u-ana' })] })
    await click(button('Add fight'))
    expect(flash()).toBe('Both fighter names are required')

    await type(field('Fighter A'), ' Aspinall ')
    await type(field('Fighter B'), 'Gane')
    await type(field('Weight class'), 'Heavyweight')
    await click(button('5 rounds'))
    await click(button('Favorite: Aspinall'))
    db.intercept = denied
    await click(button('Add fight'))
    expect(flash()).toBe('Add failed: denied')
    db.intercept = () => undefined
    await click(button('Add fight'))
    expect(sent('fights', 'insert').at(-1).row).toEqual({
      event_id: 1, bout_order: 2, fighter_a: 'Aspinall', fighter_b: 'Gane', weight_class: 'Heavyweight', rounds: 5, favorite: 'a',
    })
    expect(field('Fighter A').value).toBe('')
    expect(text()).toContain('Aspinall vs Gane')

    db.intercept = denied
    await click(button('Delete Topuria vs Pimblett'))
    await click(button('Sure? Delete Topuria vs Pimblett'))
    expect(flash()).toBe('Delete failed: denied')
    db.intercept = () => undefined
    await click(button('Delete Topuria vs Pimblett'))
    await click(button('Sure? Delete Topuria vs Pimblett'))
    expect(storedFight()).toBeUndefined()
    expect(text()).not.toContain('Topuria')
  })

  it('take the place under the last one, even after a fight above it is deleted', async () => {
    await openAdmin({
      fights: [1, 2, 3].map(n => fight({ id: 10 + n, bout_order: n, fighter_a: `Red ${n}`, fighter_b: `Blue ${n}` })),
    })
    const add = async (a, b) => {
      await type(field('Fighter A'), a)
      await type(field('Fighter B'), b)
      await click(button('Add fight'))
    }
    await click(button('Delete Red 2 vs Blue 2'))
    await click(button('Sure? Delete Red 2 vs Blue 2'))
    await add('Jones', 'Aspinall')
    // Counting the fights left would make it a second "Bout 3".
    expect(db.tables.fights.map(f => [f.fighter_a, f.bout_order])).toEqual([['Red 1', 1], ['Red 3', 3], ['Jones', 4]])

    // On an empty card the first one is the main event.
    for (const name of ['Red 1 vs Blue 1', 'Red 3 vs Blue 3', 'Jones vs Aspinall']) {
      await click(button(`Delete ${name}`))
      await click(button(`Sure? Delete ${name}`))
    }
    await add('Pereira', 'Ankalaev')
    expect(db.tables.fights.map(f => f.bout_order)).toEqual([1])
  })

  it('are graded a tap at a time, and scratched', async () => {
    await openAdmin({ events: [STARTED] })
    await click(button('Winner: Topuria'))
    await click(button('Method: Submission'))
    await click(button('Ended in round 3'))
    expect(storedFight()).toMatchObject({ winner: 'a', method: 'sub', end_round: 3 })
    await click(button('Ended in round 3'))
    expect(storedFight().end_round).toBeNull()
    await click(button('Ended in round 2'))
    await click(button('Method: Decision')) // no round to a decision
    expect(storedFight()).toMatchObject({ method: 'dec', end_round: null })
    await click(button('Draw'))
    expect(storedFight()).toMatchObject({ winner: 'draw', method: null })
    await click(button('NC (no contest)'))
    await click(button('NC (no contest)'))
    expect(storedFight()).toMatchObject({ winner: null, method: null, end_round: null })
    await click(button('Winner: Pimblett'))
    expect(isPressed(button('Winner: Pimblett'))).toBe(true)

    db.intercept = denied
    await click(button('Scratch'))
    expect(flash()).toBe('Update failed: denied')
    expect(isPressed(button('Scratch'))).toBe(false)
    db.intercept = () => undefined
    await click(button('Scratch'))
    expect(isPressed(button('Scratch'))).toBe(true)
    expect(button('Winner: Pimblett')).toBeUndefined()
  })

  it.each(['KO/TKO', 'Submission'])('lose their round when the %s it belongs to is taken back', async (method) => {
    await openAdmin({ events: [STARTED] })
    await click(button('Winner: Topuria'))
    await click(button(`Method: ${method}`))
    await click(button('Ended in round 5'))
    await click(button(`Method: ${method}`))
    expect(storedFight()).toMatchObject({ winner: 'a', method: null, end_round: null })

    // With the round buttons gone, a round left behind could not be seen or
    // cleared, and would stop the fight becoming a three-rounder.
    await click(button(EDIT))
    const form = group('Edit Topuria vs Pimblett')
    await click(button('3 rounds', form))
    await click(button('Save', form))
    expect(storedFight().rounds).toBe(3)
  })

  it('keep their round when one finish is corrected to the other', async () => {
    await openAdmin({ events: [STARTED], fights: [fight({ winner: 'a', method: 'ko', end_round: 2 })] })
    await click(button('Method: Submission'))
    expect(storedFight()).toMatchObject({ method: 'sub', end_round: 2 })
  })
})

describe('the event being worked on', () => {
  const HOUR = 3600000
  const inHours = (h) => new Date(Date.now() + h * HOUR).toISOString()
  const tables = () => ({
    events: [event({ starts_at: inHours(-30) }), event({ id: 2, name: 'UFC 1000', starts_at: inHours(300) })],
    fights: [fight(), fight({ id: 20, event_id: 2, fighter_a: 'Jones', fighter_b: 'Aspinall' })],
  })

  it('stays up when its last fight is graded late, until the admin picks another', async () => {
    await openAdmin(tables())
    expect(text()).toContain('Add fight · UFC 999')
    await click(button('Winner: Topuria'))
    expect(text()).toContain('Add fight · UFC 999')
    await click(button('Method: KO/TKO'))
    await click(button('Ended in round 2'))
    expect(storedFight()).toMatchObject({ winner: 'a', method: 'ko', end_round: 2 })
    expect(storedFight(20).winner).toBeNull()

    await click([...group('Events').querySelectorAll('button')][1])
    expect(text()).toContain('Add fight · UFC 1000')
  })

  it('stays up when its own start is moved past another event\'s', async () => {
    await openAdmin({ ...tables(), events: [event({ starts_at: inHours(200) }), event({ id: 2, name: 'UFC 1000', starts_at: inHours(300) })] })
    await click(button('Edit UFC 999'))
    await type(field('Event start time'), '2099-06-01T22:00')
    await click(button('Save changes'))
    expect(text()).toContain('Add fight · UFC 999')
  })
})

describe('editing a fight', () => {
  const form = () => group(EDIT)

  it('starts from what is there, saves every field and hands focus back', async () => {
    await openAdmin()
    const edit = button(EDIT)
    expect(edit.getAttribute('aria-expanded')).toBe('false')
    await click(edit)
    expect(edit.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(field('Fighter A', form()))
    expect(['Fighter A', 'Fighter B', 'Weight class'].map(f => field(f, form()).value)).toEqual(['Topuria', 'Pimblett', 'Lightweight'])
    expect(isPressed(button('5 rounds', form()))).toBe(true)
    expect(isPressed(button('Favorite: Topuria', form()))).toBe(true)

    await type(field('Fighter A', form()), ' Ilia Topuria ')
    await type(field('Fighter B', form()), 'Charles Oliveira')
    await type(field('Weight class', form()), '')
    await click(button('3 rounds', form()))
    await click(button('Favorite: Charles Oliveira', form()))
    await click(button('Save', form()))
    expect(storedFight()).toMatchObject({
      fighter_a: 'Ilia Topuria', fighter_b: 'Charles Oliveira', weight_class: null, rounds: 3, favorite: 'b', event_id: 1, bout_order: 1,
    })
    expect(form()).toBeUndefined()
    expect(heard(document.activeElement)).toBe('Edit Ilia Topuria vs Charles Oliveira')
    await click(button('Event'))
    expect(text()).toContain('Charles Oliveira')
  })

  it('cancels without writing, and a second look starts afresh', async () => {
    await openAdmin()
    await click(button(EDIT))
    await type(field('Fighter A', form()), 'Nobody')
    await click(button('Cancel', form()))
    expect(form()).toBeUndefined()
    expect(document.activeElement).toBe(button(EDIT))
    expect(sent('fights', 'update')).toHaveLength(0)
    await click(button(EDIT))
    expect(field('Fighter A', form()).value).toBe('Topuria')
    await click(button(EDIT)) // the button closes it too
    expect(form()).toBeUndefined()
  })

  it('keeps the form open, with the reason, when it can\'t be saved', async () => {
    await openAdmin()
    await click(button(EDIT))
    await type(field('Fighter B', form()), '   ')
    await click(button('Save', form()))
    expect(flash()).toBe('Both fighter names are required')
    expect(sent('fights', 'update')).toHaveLength(0)

    await type(field('Fighter B', form()), 'Gaethje')
    db.intercept = denied
    await click(button('Save', form()))
    expect(flash()).toBe('Update failed: denied')
    expect(field('Fighter B', form()).value).toBe('Gaethje')
    db.intercept = (r) => { if (r.op === 'update') throw new TypeError('Load failed') }
    await click(button('Save', form()))
    expect(flash()).toBe('Update failed: Load failed')
  })

  it('explains why a fight that ended in round 5 can\'t become a three-rounder', async () => {
    await openAdmin({ events: [STARTED], fights: [fight({ winner: 'a', method: 'ko', end_round: 5 })] })
    await click(button(EDIT))
    await click(button('3 rounds', form()))
    await click(button('Save', form()))
    expect(flash()).toBe('A 3-round fight can\'t end in round 5 — change the result or the rounds first')
    expect(sent('fights', 'update')).toHaveLength(0)
    expect(form()).toBeDefined()

    await click(button('Ended in round 2'))
    await click(button('Save', form()))
    expect(storedFight()).toMatchObject({ rounds: 3, end_round: 2 })
  })

  it('sends one write for a double tap on Save', async () => {
    await openAdmin()
    await click(button(EDIT))
    const slow = deferred()
    db.intercept = (r) => (r.op === 'update' ? slow.promise : undefined)
    await click(button('Save', form()))
    await click(button('Save', form()))
    expect(sent('fights', 'update')).toHaveLength(1)
    slow.resolve(undefined)
    await settle()
    expect(form()).toBeUndefined()
  })
})

describe('assisted grading', () => {
  const PASTED = 'Lightweight\tIlia Topuria\tdef.\tPaddy Pimblett\tKO (punch)\t2\t3:10'
  const CARD = [
    fight({ fighter_a: 'Paddy Pimblett', fighter_b: 'Ilia Topuria', rounds: 3 }),
    fight({ id: 11, bout_order: 2, fighter_a: 'Aspinall', fighter_b: 'Gane' }),
  ]
  const wikiPage = (...rows) => `<table><tr><th>Weight class</th><th>Method</th></tr>${rows.map(cells =>
    `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`
  const respond = (body, ok = true) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok, status: ok ? 200 : 404, text: async () => body })
  const PROPOSE = 'Propose from Wikipedia (UFC_999)'
  const paste = async (rows) => {
    await click(button('Paste the results table'))
    await type(field('Pasted results table'), rows)
    await click(button('Parse pasted table'))
  }

  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })

  it('waits for the event to start', async () => {
    await openAdmin()
    expect(text()).not.toContain('Assisted grading')
    closePage()
    await openAdmin({ events: [{ ...STARTED, wiki_slug: null }] })
    expect(text()).toContain('Set the event\'s Wikipedia slug')
  })

  it('proposes results from the event\'s page, for the admin to apply', async () => {
    const fetched = respond(wikiPage(
      ['Lightweight', 'Ilia Topuria (c)', 'def.', 'Paddy Pimblett', 'KO (punch)', '2', '3:10'],
      ['Heavyweight', 'Tom Aspinall', 'def.', 'Ciryl Gane', 'Decision (unanimous)', '5', '5:00']))
    await openAdmin({ events: [STARTED], fights: CARD })
    await click(button(PROPOSE))
    expect(fetched.mock.calls[0][0]).toBe('https://en.wikipedia.org/api/rest_v1/page/html/UFC_999')
    expect(text()).toContain('Ilia Topuria · KO/TKO · R2')
    expect(text()).toContain('name match is fuzzy — double-check')
    expect(storedFight()).toMatchObject({ winner: null })

    await click(button('Apply: Paddy Pimblett vs Ilia Topuria'))
    expect(storedFight()).toMatchObject({ winner: 'b', method: 'ko', end_round: 2 })
    expect(button('Re-apply: Paddy Pimblett vs Ilia Topuria')).toBeDefined()
    await click(button('Apply all'))
    // A decision's round only says how long the fight was: it isn't recorded.
    expect(storedFight(11)).toMatchObject({ winner: 'a', method: 'dec', end_round: null })
  })

  it('applies a draw with no method or round, and leaves an unclear one to the admin', async () => {
    await openAdmin({ events: [STARTED], fights: CARD })
    await paste([
      'Lightweight\tIlia Topuria\tvs.\tPaddy Pimblett\tDraw (majority)\t3\t5:00',
      'Heavyweight\tTom Aspinall\tvs.\tCiryl Gane\tOverturned\t1\t5:00',
    ].join('\n'))
    expect(text()).toContain('Aspinall vs Gane → unclear — grade by hand')
    await click(button('Apply all'))
    expect(storedFight()).toMatchObject({ winner: 'draw', method: null, end_round: null })
    expect(storedFight(11).winner).toBeNull()
  })

  it('records no round for a win it can\'t name the method of', async () => {
    await openAdmin({ events: [STARTED], fights: CARD })
    await paste('Lightweight\tIlia Topuria\tdef.\tPaddy Pimblett\tDQ (illegal knee)\t2\t3:10')
    await click(button('Apply: Paddy Pimblett vs Ilia Topuria'))
    expect(storedFight()).toMatchObject({ winner: 'b', method: null, end_round: null })
  })

  it('explains a result that doesn\'t fit the fight\'s rounds', async () => {
    await openAdmin({ events: [STARTED], fights: CARD })
    await paste(PASTED.replace('\t2\t', '\t4\t'))
    await click(button('Apply: Paddy Pimblett vs Ilia Topuria'))
    expect(flash()).toBe('A 3-round fight can\'t end in round 4 — change the result or the rounds first')
    expect(storedFight().winner).toBeNull()
  })

  it('falls back to pasting when Wikipedia fails, and says when nothing matched', async () => {
    respond('', false)
    await openAdmin({ events: [STARTED], fights: CARD })
    await click(button(PROPOSE))
    expect(flash()).toBe('Wikipedia fetch failed — try the paste fallback')
    await type(field('Pasted results table'), 'nothing here')
    await click(button('Parse pasted table'))
    expect(flash()).toBe('Nothing parseable in the pasted text')
    await click(button('Hide paste box'))
    expect(field('Pasted results table')).toBeNull()

    vi.restoreAllMocks()
    respond('<p>No table yet</p>')
    await click(button(PROPOSE))
    expect(flash()).toBe('No fights matched the Wikipedia results')
  })

  it('fetches once however often the button is tapped', async () => {
    const slow = deferred()
    const fetched = vi.spyOn(globalThis, 'fetch').mockReturnValue(slow.promise)
    await openAdmin({ events: [STARTED], fights: CARD })
    await click(button(PROPOSE))
    await click(button('Fetching…'))
    expect(fetched).toHaveBeenCalledTimes(1)
    slow.resolve({ ok: true, text: async () => '' })
    await settle()
    expect(button(PROPOSE)).toBeDefined()
  })

  describe('on another event', () => {
    const TWO_CARDS = {
      events: [STARTED, { ...STARTED, id: 2, name: 'UFC 1000', wiki_slug: 'UFC_1000' }],
      fights: [...CARD, fight({ id: 20, event_id: 2, fighter_a: 'Jones', fighter_b: 'Miocic' })],
    }
    const show = (name) => click([...group('Events').querySelectorAll('button')].find(b => b.textContent.startsWith(name)))

    it('starts afresh: no proposals or pasted text from the last one', async () => {
      await openAdmin(TWO_CARDS)
      await show('UFC 999')
      await paste(PASTED)
      expect(button('Apply all')).toBeDefined()

      await show('UFC 1000')
      expect(text()).toContain('Add fight · UFC 1000')
      expect(text()).toContain('Assisted grading')
      expect(button('Apply all')).toBeUndefined()
      expect(field('Pasted results table')).toBeNull()
      await click(button('Paste the results table'))
      expect(field('Pasted results table').value).toBe('')
    })

    it.each([
      ['finds nothing', { ok: true, text: async () => '' }],
      ['fails', { ok: false, status: 404, text: async () => '' }],
    ])('says nothing about the last one\'s Wikipedia page when its fetch %s late', async (_, answer) => {
      const slow = deferred()
      vi.spyOn(globalThis, 'fetch').mockReturnValue(slow.promise)
      await openAdmin(TWO_CARDS)
      await show('UFC 999')
      await click(button(PROPOSE))
      await show('UFC 1000')
      slow.resolve(answer)
      await settle()
      expect(flash()).toBe('')
      expect(field('Pasted results table')).toBeNull()
    })
  })
})
