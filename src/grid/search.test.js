import { describe, it, expect } from 'vitest'
import { foldName, createNameSearch } from './search.js'
import { PLAYERS as NHL } from '../faceoff/puzzle.js'
import { PLAYERS as NFL } from '../gridiron/puzzle.js'
import { FIGHTERS as MMA } from '../knockout/puzzle.js'
import { AKA as NHL_AKA } from '../faceoff/aka.js'
import { AKA as NFL_AKA } from '../gridiron/aka.js'
import { AKA as MMA_AKA } from '../knockout/aka.js'

const names = (list) => list.map(e => e.n)
const searchOf = (list, aka) => createNameSearch(list.map(n => ({ n })), aka)

describe('foldName', () => {
  it.each([
    // Accents, from NFKD + dropping the combining marks.
    ['Teemu Selänne', 'teemuselanne'],
    ['Paul Šťastný', 'paulstastny'],
    ['Côté', 'cote'],
    ['Bergström', 'bergstrom'],
    ['Jiří Procházka', 'jiriprochazka'],
    ['ÉMILE', 'emile'],
    // Letters NFKD can't split, upper and lower case.
    ['Jan Błachowicz', 'janblachowicz'],
    ['BŁACHOWICZ', 'blachowicz'],
    ['Ødegaard', 'odegaard'],
    ['Søren', 'soren'],
    ['Đorđević', 'dordevic'],
    ['Weiß', 'weiss'],
    ['WEIẞ', 'weiss'],
    ['Æsir', 'aesir'],
    ['Œuvre', 'oeuvre'],
    ['Þór', 'thor'],
    ['Guðmundsson', 'gudmundsson'],
    ['Işıl', 'isil'],
    ['İlhan', 'ilhan'],
    // Dots, spaces, hyphens and dashes all go.
    ['T.J. Watt', 'tjwatt'],
    ['t.j.watt', 'tjwatt'],
    ['TJ Watt', 'tjwatt'],
    ['  St.  Louis ', 'stlouis'],
    ['Jean-Pierre', 'jeanpierre'],
    ['Jean Pierre', 'jeanpierre'],
    ['Jean–Pierre', 'jeanpierre'],
    ['Odell Beckham Jr.', 'odellbeckhamjr'],
    // Apostrophes: straight, curly (a phone's default), modifier letter,
    // backtick and acute accent.
    ["Ryan O'Reilly", 'ryanoreilly'],
    ['Ryan O’Reilly', 'ryanoreilly'],
    ['Ryan O‘Reilly', 'ryanoreilly'],
    ['Ryan Oʼ Reilly', 'ryanoreilly'],
    ['Ryan O`Reilly', 'ryanoreilly'],
    ['Ryan O´Reilly', 'ryanoreilly'],
    // Digits stay; full-width letters fold to plain ones.
    ['Mr. Game 7', 'mrgame7'],
    ['ＪＯＮＥＳ', 'jones'],
    // Nothing left.
    ['', ''],
    ['. - \'', ''],
    [undefined, ''],
    [null, ''],
  ])('%s → %s', (typed, folded) => {
    expect(foldName(typed)).toBe(folded)
  })

  it('keeps different names apart', () => {
    expect(foldName('Selanne')).not.toBe(foldName('Selane'))
    expect(foldName('Jon Jones')).not.toBe(foldName('John Jones'))
    expect(foldName('Ødegaard')).not.toBe(foldName('Edegaard'))
  })
})

describe('createNameSearch', () => {
  it('finds bank names typed with accents, and accented names typed without', () => {
    const search = searchOf(['Teemu Selanne', 'Paul Šťastný', 'Jan Błachowicz'])
    expect(names(search.find('Selänne'))).toEqual(['Teemu Selanne'])
    expect(names(search.find('stastny'))).toEqual(['Paul Šťastný'])
    expect(names(search.find('BLACHOWICZ'))).toEqual(['Jan Błachowicz'])
  })

  it('ignores dots, spaces, apostrophes and hyphens', () => {
    const search = searchOf(['T.J. Watt', 'J.J. Watt', "Ryan O'Reilly", 'Martin St. Louis', 'Marc-Andre Fleury', 'BJ Penn'])
    expect(names(search.find('tj watt'))).toEqual(['T.J. Watt'])
    expect(names(search.find('t.j.watt'))).toEqual(['T.J. Watt'])
    expect(names(search.find('watt'))).toEqual(['T.J. Watt', 'J.J. Watt'])
    expect(names(search.find('o’reilly'))).toEqual(["Ryan O'Reilly"])
    expect(names(search.find('st louis'))).toEqual(['Martin St. Louis'])
    expect(names(search.find('marc andré'))).toEqual(['Marc-Andre Fleury'])
    expect(names(search.find('B.J. Penn'))).toEqual(['BJ Penn'])
  })

  it('finds nothing for a query with no letters, or letters no name has', () => {
    const search = searchOf(['T.J. Watt', 'Teemu Selanne'])
    expect(search.find('')).toEqual([])
    expect(search.find(' .- ')).toEqual([])
    expect(search.find('zzqxj')).toEqual([])
    expect(search.find('selannex')).toEqual([])
    expect(search.find('tjw att x')).toEqual([])
  })

  it('lists matches at the start of a name or surname first, each group in entry order', () => {
    const search = searchOf(['Alexander Ovechkin', 'Mario Lemieux', 'Wanderlei Silva', 'Brendan Lemieux', 'Lenny Leon'])
    expect(names(search.find('le'))).toEqual(['Mario Lemieux', 'Brendan Lemieux', 'Lenny Leon', 'Alexander Ovechkin', 'Wanderlei Silva'])
    // A start after a dot, apostrophe or hyphen counts too.
    const marks = searchOf(['Jamal Reilly', "Ryan O'Reilly", 'Marc-Andre Fleury', 'Sandre Smith'])
    expect(names(marks.find('reilly'))).toEqual(['Jamal Reilly', "Ryan O'Reilly"])
    expect(names(marks.find('andre'))).toEqual(['Marc-Andre Fleury', 'Sandre Smith'])
  })

  it('counts a name as starting with the query if any occurrence does', () => {
    // "megan anderson": "an" first shows up inside "Megan", then starts "Anderson".
    const search = searchOf(['Dan Smith', 'Megan Anderson'])
    expect(names(search.find('an'))).toEqual(['Megan Anderson', 'Dan Smith'])
  })

  it('lists a match that runs on from one word into the next after those that line up with the words', () => {
    const search = searchOf(['Matthew Stafford', 'Clay Matthews', 'BenJarvus Green-Ellis', 'Joe Greene', 'T.J. Oshie', 'Josh Norris'])
    // "matthewstafford" starts with "matthews", but only by running on from
    // "Matthew" into "Stafford" with no gap typed.
    expect(names(search.find('matthews'))).toEqual(['Clay Matthews', 'Matthew Stafford'])
    expect(names(search.find('greene'))).toEqual(['Joe Greene', 'BenJarvus Green-Ellis'])
    expect(names(search.find('josh'))).toEqual(['Josh Norris', 'T.J. Oshie'])
    // Typing the gap lines it up again (and splits the other name's word).
    expect(names(search.find('matthew s'))).toEqual(['Matthew Stafford', 'Clay Matthews'])
    expect(names(search.find('green e'))).toEqual(['BenJarvus Green-Ellis', 'Joe Greene'])
  })

  it('still finds a name typed with its gaps left out, ahead of matches inside a word', () => {
    const search = searchOf(['Mstlouisa Inside', 'Martin St. Louis', 'Atjwatt Inside', 'T.J. Watt'])
    expect(names(search.find('stlouis'))).toEqual(['Martin St. Louis', 'Mstlouisa Inside'])
    expect(names(search.find('tjwatt'))).toEqual(['T.J. Watt', 'Atjwatt Inside'])
  })

  it('never matches from inside one word on into the next unless the query types the gap', () => {
    const search = searchOf(['Petr Yan', 'Wayne Gretzky', 'Donald Cerrone', 'Chris Pronger', 'Josh Allen'])
    expect(search.find('ryan')).toEqual([])
    expect(search.find('eg')).toEqual([])
    expect(search.find('dc')).toEqual([])
    expect(search.find('sprong')).toEqual([])
    expect(search.find('hall')).toEqual([])
    expect(search.matches('Wayne Gretzky', 'eg')).toBe(false)
    // The old search's substring matches all still work.
    expect(names(search.find('ne gretzky'))).toEqual(['Wayne Gretzky'])
    expect(names(search.find('sh al'))).toEqual(['Josh Allen'])
    expect(search.matches('Wayne Gretzky', 'ne gr')).toBe(true)
  })

  it('takes a space, dot, hyphen or apostrophe typed at the end as the end of a word', () => {
    const search = searchOf(['Bobby Orr', 'Bo Horvat', 'Patrick Roy', 'P.K. Subban', 'Johnny Boychuk', 'John-Michael Liles'])
    expect(names(search.find('bo '))).toEqual(['Bo Horvat', 'Bobby Orr', 'Johnny Boychuk'])
    expect(names(search.find('bo'))).toEqual(['Bobby Orr', 'Bo Horvat', 'Johnny Boychuk'])
    expect(names(search.find('p.'))).toEqual(['P.K. Subban', 'Patrick Roy'])
    expect(names(search.find('john-'))).toEqual(['John-Michael Liles', 'Johnny Boychuk'])
    expect(names(search.find("john'"))).toEqual(['John-Michael Liles', 'Johnny Boychuk'])
  })

  it('lets a player leave out an apostrophe, or the dots between initials, and still line up', () => {
    // Each first name runs on across a real gap; the second crosses only an
    // apostrophe or the dot between two initials.
    const search = searchOf(['Lev Eonson', "Le'Veon Bell", 'T Jonas', 'T.J. Watt'])
    expect(names(search.find('leveon'))).toEqual(["Le'Veon Bell", 'Lev Eonson'])
    expect(names(search.find('tj'))).toEqual(['T.J. Watt', 'T Jonas'])
    // And a query's dots between initials may fall inside a name's word.
    const plain = searchOf(['Bjorn Bjornsson', 'BJ Penn'])
    expect(names(plain.find('b.j. penn'))).toEqual(['BJ Penn'])
    expect(names(plain.find('b.j.'))).toEqual(['BJ Penn', 'Bjorn Bjornsson'])
  })

  it('still finds a name whose word the query splits, after those it lines up with', () => {
    const search = searchOf(['Andrew Lafferty', 'Pat LaFontaine', 'Jean La Fontaine'])
    expect(names(search.find('la fontaine'))).toEqual(['Jean La Fontaine', 'Pat LaFontaine'])
    expect(names(search.find('lafontaine'))).toEqual(['Pat LaFontaine', 'Jean La Fontaine'])
  })

  it('applies the limit after ranking, and skips excluded names', () => {
    const search = searchOf(['Alan One', 'Alan Two', 'Andy Three', 'Anna Four'])
    expect(names(search.find('an', { limit: 2 }))).toEqual(['Andy Three', 'Anna Four'])
    expect(names(search.find('an', { limit: 3 }))).toEqual(['Andy Three', 'Anna Four', 'Alan One'])
    expect(names(search.find('an', { exclude: new Set(['Andy Three', 'Alan One']) }))).toEqual(['Anna Four', 'Alan Two'])
    expect(search.find('an', { limit: 0 })).toEqual([])
  })

  it('returns the entries themselves, extra fields and all', () => {
    const wayne = { n: 'Wayne Gretzky', f: 99 }
    expect(createNameSearch([wayne]).find('gretzky')[0]).toBe(wayne)
  })

  describe('nicknames', () => {
    const search = searchOf(['Wayne Gretzky', 'Alexander Ovechkin', 'Daniel Cormier', 'Mirko Cro Cop', 'Theo Fleury'], {
      'Wayne Gretzky': ['The Great One'],
      'Alexander Ovechkin': ['Ovi'],
      'Daniel Cormier': ['DC'],
      'Mirko Cro Cop': ['Mirko Filipović'],
    })

    it('match from the start of the whole nickname, with or without its "The"', () => {
      expect(names(search.find('The Great One'))).toEqual(['Wayne Gretzky'])
      expect(names(search.find('the great'))).toEqual(['Wayne Gretzky'])
      expect(names(search.find('great one'))).toEqual(['Wayne Gretzky'])
      expect(names(search.find('Mirko Filipovic'))).toEqual(['Mirko Cro Cop'])
    })

    it('never match inside a nickname', () => {
      expect(search.find('one')).toEqual([])
      expect(search.find('reat')).toEqual([])
      expect(search.find('filipovic')).toEqual([])
    })

    it('need four letters, or the whole of a shorter nickname', () => {
      // "the" alone is no nickname search (Theo Fleury's own name still matches).
      expect(names(search.find('the'))).toEqual(['Theo Fleury'])
      expect(names(search.find('the g'))).toEqual(['Wayne Gretzky'])
      expect(names(search.find('ovi'))).toEqual(['Alexander Ovechkin'])
      expect(names(search.find('dc'))).toEqual(['Daniel Cormier'])
      const ovi = searchOf(['Alexander Ovechkin'], { 'Alexander Ovechkin': ['Ovi'] })
      expect(ovi.matches('Alexander Ovechkin', 'ovi')).toBe(true)
      expect(ovi.matches('Alexander Ovechkin', 'vi')).toBe(false)
    })

    it('rank with the matches at the start of a name', () => {
      const ranked = searchOf(['Jack Roslovic', 'Alexander Ovechkin'], { 'Alexander Ovechkin': ['Ovi'] })
      // "ovi" sits inside Roslovic's name, but is Ovechkin's whole nickname.
      expect(names(ranked.find('ovi'))).toEqual(['Alexander Ovechkin', 'Jack Roslovic'])
    })

    it('take a typed end of a word as names do', () => {
      const ranked = searchOf(['Johnny Gaudreau', 'John Madden'], { 'Johnny Gaudreau': ['Johnny Hockey'] })
      // "john " is all of John Madden's first name, but not of "Johnny".
      expect(names(ranked.find('john '))).toEqual(['John Madden', 'Johnny Gaudreau'])
      expect(names(ranked.find('johnny h'))).toEqual(['Johnny Gaudreau'])
      expect(names(search.find('the great '))).toEqual(['Wayne Gretzky'])
    })
  })

  describe('matches', () => {
    const search = searchOf(['T.J. Watt', 'Wayne Gretzky'], { 'Wayne Gretzky': ['The Great One'] })

    it('agrees with find, nicknames included', () => {
      expect(search.matches('T.J. Watt', 'tj')).toBe(true)
      expect(search.matches('T.J. Watt', 'jwa')).toBe(true)
      expect(search.matches('T.J. Watt', 'gretzky')).toBe(false)
      expect(search.matches('Wayne Gretzky', 'great one')).toBe(true)
      expect(search.matches('Wayne Gretzky', 'one')).toBe(false)
    })

    it('matches nobody on a query with no letters', () => {
      expect(search.matches('T.J. Watt', '')).toBe(false)
      expect(search.matches('T.J. Watt', '. .')).toBe(false)
    })

    it('folds a name it was not built with', () => {
      expect(search.matches('Teemu Selänne', 'selanne')).toBe(true)
      expect(search.matches('Teemu Selänne', 'gretzky')).toBe(false)
    })
  })
})

// The real banks, as each page builds its search (Knockout lists the most
// famous first).
const byFame = (list) => [...list].sort((a, b) => b.f - a.f)
// [typed, the names it must list first, in order] (audit F8 review: the
// first two used to list Matthew Stafford and BenJarvus Green-Ellis first,
// and Enter picks the first).
const GAMES = [
  { name: 'Faceoff', bank: NHL, aka: NHL_AKA, entries: NHL, firsts: [
    ['bo ', ['Bo Horvat']], ['p.', ['P.K. Subban']], ['al ', ['Al MacInnis']],
    ['josh', ['Josh Morrissey', 'Josh Norris', 'Josh Bailey', 'Josh Manson', 'T.J. Oshie']],
  ] },
  { name: 'Gridiron', bank: NFL, aka: NFL_AKA, entries: NFL, firsts: [
    ['matthews', ['Clay Matthews']], ['greene', ['Joe Greene', 'Kevin Greene']], ['matt ', ['Matt Ryan']],
    ['a.', ['A.J. Green']],
  ] },
  { name: 'Knockout', bank: MMA, aka: MMA_AKA, entries: byFame(MMA), firsts: [
    ['a.', ['A.J. McKee']], ['ryan', ['Ryan Bader']], ['dc', ['Daniel Cormier']],
  ] },
]

// A name's words as a player might type one: split at every gap, and with
// apostrophes and initials joined too ("O'Reilly" → o, reilly, oreilly;
// "T.J." → t, j, tj).
function wordsOf(name) {
  const lower = name.toLowerCase()
  const joined = lower.replace(/'/g, '').replace(/\b([a-z])\.(?=[a-z]\b)/g, '$1')
  return new Set([...lower.split(/[^a-z]+/), ...joined.split(/[^a-z]+/)].filter(Boolean))
}

describe.each(GAMES)('$name bank', ({ bank, aka, entries, firsts }) => {
  const search = createNameSearch(entries, aka)
  const hasNickname = (n, start) => (aka[n] ?? []).some(nick => foldName(nick.replace(/^the\s+/i, '')).startsWith(start) || foldName(nick).startsWith(start))

  it.each(firsts)('lists %j first as %j', (typed, first) => {
    expect(names(search.find(typed, { limit: 8 })).slice(0, first.length)).toEqual(first)
  })

  it('lists everyone with a word a search spells whole before anyone it only runs on or into', () => {
    const words = new Set(bank.flatMap(e => [...wordsOf(e.n)]).filter(w => w.length >= 2))
    for (const word of words) {
      const hits = names(search.find(word))
      const whole = hits.map((n, i) => (wordsOf(n).has(word) ? i : -1)).filter(i => i >= 0)
      // Neither a word nor a nickname of theirs starts with it: the search
      // only runs on into it across a gap, or finds it inside a word.
      const runsOn = hits.map((n, i) => ([...wordsOf(n)].some(w => w.startsWith(word)) || hasNickname(n, word) ? -1 : i))
        .filter(i => i >= 0)
      expect(whole.length, word).toBeGreaterThan(0)
      if (runsOn.length) expect(Math.max(...whole), `${word}: ${hits.join(', ')}`).toBeLessThan(Math.min(...runsOn))
    }
  })

  it('lists everyone with a first name a search ends with a space before anyone whose word only starts with it', () => {
    const firstNames = new Set(bank.map(e => e.n.split(' ')[0].toLowerCase()).filter(w => /^[a-z]{2,}$/.test(w)))
    for (const first of firstNames) {
      const hits = names(search.find(`${first} `))
      const whole = hits.map((n, i) => (wordsOf(n).has(first) ? i : -1)).filter(i => i >= 0)
      const longer = hits.map((n, i) => (!wordsOf(n).has(first) && !hasNickname(n, first) ? i : -1)).filter(i => i >= 0)
      expect(whole.length, first).toBeGreaterThan(0)
      if (longer.length) expect(Math.max(...whole), `${first}: ${hits.join(', ')}`).toBeLessThan(Math.min(...longer))
    }
  })

  it('finds every answer by its full name, spelled with or without its punctuation', () => {
    for (const { n } of bank) {
      expect(names(search.find(n, { limit: 8 }))).toContain(n)
      expect(names(search.find(n.replace(/[^A-Za-z0-9]/g, ''), { limit: 8 }))).toContain(n)
      expect(names(search.find(n.replace(/[^A-Za-z0-9]+/g, ' ').toUpperCase(), { limit: 8 }))).toContain(n)
    }
  })

  it('gives every nickname to an answer in the bank, and to that answer alone', () => {
    const owners = new Map()
    for (const [name, nicknames] of Object.entries(aka)) {
      expect(bank.filter(e => e.n === name), name).toHaveLength(1)
      expect(nicknames.length).toBeGreaterThan(0)
      for (const nick of nicknames) {
        const key = foldName(nick)
        expect(key.length, nick).toBeGreaterThan(1)
        expect(owners.get(key), `${nick} is ${owners.get(key)}'s too`).toBeUndefined()
        owners.set(key, name)
        // Typing the whole nickname puts its answer first.
        expect(search.find(nick)[0]?.n, nick).toBe(name)
      }
    }
  })
})
