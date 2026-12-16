import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { addDays, dateDay } from '../dateMath.js'
import { GRID_CUTOVER, gridKey } from './engine.js'
import {
  getDailyPuzzle as faceoff, PLAYERS as NHL, fitsOn as nhlFitsOn, UNDEALT_PAIRS as NHL_UNDEALT,
} from '../faceoff/puzzle.js'
import {
  getDailyPuzzle as gridiron, PLAYERS as NFL, fitsOn as nflFitsOn, UNDEALT_PAIRS as NFL_UNDEALT,
} from '../gridiron/puzzle.js'
import { getDailyPuzzle as knockout, FIGHTERS as MMA, fitsOn as mmaFitsOn } from '../knockout/puzzle.js'

const GAMES = { faceoff, gridiron, knockout }
const SHIPPED_DAY = '2026-10-22'
const NEW_DAY = '2026-10-25'
// Gridiron's and Faceoff's second correction batch (audit F293) starts here.
const BATCH_2 = '2026-12-19'
const BEFORE_BATCH_2 = '2026-12-18'
// Gridiron's and Faceoff's third batches (more of F293) start here; they
// change no board before 2027-01-15 and 2027-01-27 respectively.
const BATCH_3 = '2026-12-20'
// Gridiron's fourth (Eric Weddle) starts here; it changes no board before
// 2027-05-13.
const BATCH_4 = '2026-12-21'
// Gridiron's fifth (Griffen, Mac Jones, Ingram) starts here; it changes no board
// before 2027-02-12.
const BATCH_5 = '2026-12-22'
// Gridiron stops dealing ARI x CLE and CHI x TB from here, and Faceoff
// CBJ x NJD and VAN x VGK; that changes no board before 2027-02-21 and
// 2027-02-10 respectively, the first from here on that dealt one of them.
const STOP_DAY = '2026-12-23'
const nhl = (name) => NHL.find(p => p.n === name)
const nfl = (name) => NFL.find(p => p.n === name)
const mma = (name) => MMA.find(f => f.n === name)

// Shipped boards must never change. Every grid from 2025-01-01 to the day
// before the cutover was compared with the original in-page generators when
// the engine was extracted (and again in review, in four time zones); these
// fingerprints freeze that whole history.
describe('shipped grids', () => {
  const HISTORY = {
    faceoff: 'eea78266b0972d9152a1a419ee69201b09bc4a289d9efcfe9991e0fa844afc1b',
    gridiron: '41e4caa88f363b23f2b01a9310a722a9f577533d2a8211653e75e9852ed6ddd1',
    knockout: '939c05f221372060c5fcf995098eb312a052ae1bc46c3c01ee812ec16c091a58',
  }
  for (const [game, hash] of Object.entries(HISTORY)) {
    it(`${game}: every board from 2025-01-01 to 2026-10-24 is as dealt`, () => {
      expect(GRID_CUTOVER).toBe('2026-10-25')
      const history = []
      for (let d = '2025-01-01'; d < GRID_CUTOVER; d = addDays(d, 1)) history.push([d, GAMES[game](d)])
      expect(history).toHaveLength(662)
      expect(createHash('sha256').update(JSON.stringify(history)).digest('hex')).toBe(hash)
    })
  }

  it('readable pins: the last shipped day', () => {
    expect(faceoff(SHIPPED_DAY)).toEqual({ rows: ['ALL_STAR', 'ANA', 'BUF'], cols: ['NYI', 'NYR', 'DAL'] })
    expect(gridiron(SHIPPED_DAY)).toEqual({ rows: ['SB_MVP', 'RUSH_TITLE', 'TEN'], cols: ['PRO_BOWL', 'NYJ', 'DAL'] })
    expect(knockout(SHIPPED_DAY)).toEqual({ rows: ['LHW', 'LW', 'WW'], cols: ['WEC', 'TITLE_DEF', 'BELLATOR'] })
  })
})

// The boards dealt from the first correction batch must never change either:
// these fingerprints were taken before the 2026-12-19 batch was added, and
// every later batch has to leave them as they are.
describe('grids from the cutover to the day before the second batch', () => {
  const DEALT = {
    faceoff: 'da0bf5a9cb078b77e6332bed30abb215e902f402ab5d2059525f386f10b2becf',
    gridiron: '06532f5301ddabb640f62330c37dd75fc7cd208cd4ace0517665f7a44e481c52',
    knockout: '4eb55059e41da51ffdd773adaf181f0f317b388330e3dc0a43b3822b3a81c0d6',
  }
  for (const [game, hash] of Object.entries(DEALT)) {
    it(`${game}: every board from ${NEW_DAY} to ${BEFORE_BATCH_2} is as dealt`, () => {
      const dealt = []
      for (let d = NEW_DAY; d <= BEFORE_BATCH_2; d = addDays(d, 1)) dealt.push([d, GAMES[game](d)])
      expect(dealt).toHaveLength(55)
      expect(createHash('sha256').update(JSON.stringify(dealt)).digest('hex')).toBe(hash)
    })
  }
})

// From the cutover the schedule depends on the engine, the header pools, the
// accept rules and the correction batches: a change to any of them moves these
// pins (and every board from the cutover on), so it must be deliberate.
describe('grids from the cutover', () => {
  it('the cutover day and a later one', () => {
    expect(faceoff(NEW_DAY)).toEqual({ rows: ['SEA', 'SC_CHAMP', 'CBJ'], cols: ['CGY', 'CHI', 'DET'] })
    expect(gridiron(NEW_DAY)).toEqual({ rows: ['RUSH_TITLE', 'TB', 'SB_CHAMP'], cols: ['LV', 'CLE', 'KC'] })
    expect(knockout(NEW_DAY)).toEqual({ rows: ['HOF', 'WW', 'KO_WIN'], cols: ['UFC', 'MULTI_CHAMP', 'WEC'] })
    expect(faceoff('2027-06-01')).toEqual({ rows: ['EDM', 'ALL_STAR', 'TBL'], cols: ['HART', 'CGY', 'ART_ROSS'] })
    expect(gridiron('2027-06-01')).toEqual({ rows: ['NYG', 'PHI', 'ARI'], cols: ['BAL', 'OROY', 'ATL'] })
    expect(knockout('2027-06-01')).toEqual({ rows: ['STRIKEFORCE', 'MULTI_CHAMP', 'WW'], cols: ['BELLATOR', 'FW', 'KO_WIN'] })
  })

  // Also the last day before the third batch, so it stays as dealt.
  it("the second batch's first day", () => {
    expect(faceoff(BATCH_2)).toEqual({ rows: ['SC_CHAMP', 'VGK', 'NORRIS'], cols: ['CGY', 'CHI', 'MIN'] })
    expect(gridiron(BATCH_2)).toEqual({ rows: ['MIN', 'NO', 'PHI'], cols: ['PRO_BOWL', 'BUF', 'LV'] })
    expect(knockout(BATCH_2)).toEqual({ rows: ['LW', 'KO_WIN', 'BELLATOR'], cols: ['HOF', 'ONE', 'PRIDE'] })
  })

  it("the third batches' first day, and the first board each changes", () => {
    expect(gridiron(BATCH_3)).toEqual({ rows: ['DET', 'SF', 'LAC'], cols: ['LV', 'PRO_BOWL', 'MIA'] })
    expect(gridiron('2027-01-15')).toEqual({ rows: ['RUSH_TITLE', 'PRO_BOWL', 'IND'], cols: ['OPOY', 'KC', 'TEN'] })
    expect(faceoff(BATCH_3)).toEqual({ rows: ['DET', 'VAN', 'NJD'], cols: ['NYI', 'ALL_STAR', 'NYR'] })
    expect(faceoff('2027-01-27')).toEqual({ rows: ['FLA', 'ALL_STAR', 'ART_ROSS'], cols: ['LAK', 'PIT', 'CONN_SMYTHE'] })
  })

  // Also the last day before the fifth batch, so it stays as dealt.
  it("the fourth batch's first day, and the first board it changes", () => {
    expect(gridiron(BATCH_4)).toEqual({ rows: ['DET', 'HOU', 'ATL'], cols: ['LV', 'SB_CHAMP', 'BUF'] })
    expect(gridiron('2027-05-13')).toEqual({ rows: ['PHI', 'NE', 'LAC'], cols: ['NO', 'LAR', 'SB_CHAMP'] })
  })

  // Also the last day before the 2026-12-23 stopped pairs, so it stays as dealt.
  it("the fifth batch's first day, and the first board it changes", () => {
    expect(gridiron(BATCH_5)).toEqual({ rows: ['TEN', 'JAX', 'LAR'], cols: ['SB_CHAMP', 'SF', 'TB'] })
    expect(gridiron('2027-02-12')).toEqual({ rows: ['PIT', 'NO', 'SB_CHAMP'], cols: ['BAL', 'LAC', 'CHI'] })
  })

  it("the 2026-12-23 stopped pairs' first day, and the first board they change", () => {
    expect(gridiron(STOP_DAY)).toEqual({ rows: ['DET', 'SB_MVP', 'CIN'], cols: ['PRO_BOWL', 'WAS', 'PHI'] })
    // Dealt ARI x CLE before (rows ARI, SB_CHAMP, DAL; columns LAR, NYG, CLE).
    expect(gridiron('2027-02-21')).toEqual({ rows: ['DET', 'NE', 'SB_MVP'], cols: ['RUSH_TITLE', 'NYG', 'WAS'] })
    expect(faceoff(STOP_DAY)).toEqual({ rows: ['SJS', 'FLA', 'COL'], cols: ['BOS', 'CONN_SMYTHE', 'MIN'] })
    // Dealt CBJ x NJD before (rows NSH, FLA, CBJ; columns CALDER, NJD, STL).
    expect(faceoff('2027-02-10')).toEqual({ rows: ['SC_CHAMP', 'COL', 'CBJ'], cols: ['TOR', 'BOS', 'TBL'] })
  })

  for (const [game, get] of Object.entries(GAMES)) {
    it(`${game}: no grid returns within a year of the cutover`, () => {
      const last = new Map()
      for (let d = addDays(GRID_CUTOVER, -365); d <= addDays(GRID_CUTOVER, 400); d = addDays(d, 1)) {
        const { rows, cols } = get(d)
        const key = gridKey(rows, cols)
        if (d >= GRID_CUTOVER && last.has(key)) expect(dateDay(d) - dateDay(last.get(key))).toBeGreaterThan(365)
        last.set(key, d)
      }
    })
  }
})

// A team pair dealt as a cell: one team in a row, the other in a column.
const dealsPair = ({ rows, cols }, [a, b]) =>
  (rows.includes(a) && cols.includes(b)) || (rows.includes(b) && cols.includes(a))

describe('team pairs Gridiron and Faceoff stop dealing', () => {
  it('Gridiron: CHI x CLE and DAL x KC with the second batch, then ARI x CLE and CHI x TB', () => {
    expect(NFL_UNDEALT).toEqual([
      { teams: ['CHI', 'CLE'], from: BATCH_2 },
      { teams: ['DAL', 'KC'], from: BATCH_2 },
      { teams: ['ARI', 'CLE'], from: STOP_DAY },
      { teams: ['CHI', 'TB'], from: STOP_DAY },
    ])
  })

  it('Faceoff: CBJ x NJD and VAN x VGK', () => {
    expect(NHL_UNDEALT).toEqual([
      { teams: ['CBJ', 'NJD'], from: STOP_DAY },
      { teams: ['VAN', 'VGK'], from: STOP_DAY },
    ])
  })

  for (const [game, get, pairs] of [['gridiron', gridiron, NFL_UNDEALT], ['faceoff', faceoff, NHL_UNDEALT]]) {
    it(`${game}: deals none of them from its date through 2027`, () => {
      const dealt = []
      for (const { teams, from } of pairs) {
        for (let d = from; d <= '2027-12-31'; d = addDays(d, 1)) {
          if (dealsPair(get(d), teams)) dealt.push(`${d} ${teams.join(' x ')}`)
        }
      }
      expect(dealt).toEqual([])
    })
  }
})

describe('answer checking', () => {
  it('a team header is the franchise: relocated predecessors count', () => {
    expect(nflFitsOn(NEW_DAY)(nfl('Kurt Warner'), 'LAR')).toBe(true) // St. Louis Rams
    expect(nflFitsOn(NEW_DAY)(nfl('Drew Brees'), 'LAC')).toBe(true) // San Diego Chargers
    expect(nhlFitsOn(NEW_DAY)(nhl('Joe Sakic'), 'COL')).toBe(true) // Quebec Nordiques
    expect(nhlFitsOn(NEW_DAY)(nhl('Dino Ciccarelli'), 'DAL')).toBe(true) // Minnesota North Stars
  })

  it('takes the 2026 Stanley Cup champions (Carolina beat Vegas)', () => {
    for (const name of ['Sebastian Aho', 'Taylor Hall', 'Frederik Andersen']) {
      expect(nhlFitsOn(NEW_DAY)(nhl(name), 'SC_CHAMP')).toBe(true)
    }
    expect(nhlFitsOn(NEW_DAY)(nhl('Tomas Hertl'), 'SC_CHAMP')).toBe(false)
  })

  it('drops wrong tags from the cutover, but never makes a shipped board harder', () => {
    expect(nhlFitsOn(NEW_DAY)(nhl('Dominik Hasek'), 'COL')).toBe(false)
    expect(nhlFitsOn(SHIPPED_DAY)(nhl('Dominik Hasek'), 'COL')).toBe(true)
    expect(mmaFitsOn(NEW_DAY)(mma('Dan Henderson'), 'BELLATOR')).toBe(false)
    expect(mmaFitsOn(SHIPPED_DAY)(mma('Dan Henderson'), 'BELLATOR')).toBe(true)
    // Additions count on shipped boards too.
    expect(nhlFitsOn(SHIPPED_DAY)(nhl('Bobby Orr'), 'CHI')).toBe(true)
    expect(mmaFitsOn(SHIPPED_DAY)(mma('Jon Jones'), 'SUB_WIN')).toBe(true)
  })

  it('takes the second batch\'s added answers on every board, folded into franchises', () => {
    expect(nflFitsOn(SHIPPED_DAY)(nfl('Josh Gordon'), 'CLE')).toBe(true)
    expect(nflFitsOn(BEFORE_BATCH_2)(nfl('Vinny Testaverde'), 'NE')).toBe(true)
    expect(nhlFitsOn(SHIPPED_DAY)(nhl('Jose Theodore'), 'HART')).toBe(true)
    expect(nflFitsOn(BATCH_2)(nfl('Steve Beuerlein'), 'LV')).toBe(true) // Los Angeles Raiders
    expect(nflFitsOn(BATCH_2)(nfl('Mark Rypien'), 'LAR')).toBe(true) // St. Louis Rams
    expect(nhlFitsOn(BATCH_2)(nhl('Andrew Brunette'), 'WPG')).toBe(true) // Atlanta Thrashers
    expect(nhlFitsOn(BATCH_2)(nhl('Martin Gelinas'), 'COL')).toBe(true) // Quebec Nordiques
  })

  it('drops playoff-only stints from the second batch on, never on boards dealt before it', () => {
    expect(nflFitsOn(BATCH_2)(nfl('Dalvin Cook'), 'BAL')).toBe(false)
    expect(nflFitsOn(BEFORE_BATCH_2)(nfl('Dalvin Cook'), 'BAL')).toBe(true)
    expect(nhlFitsOn(BATCH_2)(nhl('Mackenzie MacEachern'), 'CAR')).toBe(false)
    expect(nhlFitsOn(BEFORE_BATCH_2)(nhl('Mackenzie MacEachern'), 'CAR')).toBe(true)
    // A title counts for a player on injured reserve all season (Campbell, 2009 Saints).
    expect(nflFitsOn(BATCH_2)(nfl('Dan Campbell'), 'SB_CHAMP')).toBe(true)
  })

  it("takes Gridiron's third batch's added answers on every board, folded into franchises", () => {
    expect(nflFitsOn(SHIPPED_DAY)(nfl('Jim McMahon'), 'GB')).toBe(true)
    expect(nflFitsOn(BATCH_3)(nfl('Jim McMahon'), 'LAC')).toBe(true) // San Diego Chargers
    expect(nflFitsOn(BATCH_3)(nfl('Jim McMahon'), 'CLE')).toBe(false) // 1995 roster, no games
    expect(nflFitsOn(BATCH_2)(nfl('Chandler Jones'), 'ARI')).toBe(true)
    expect(nflFitsOn(BATCH_3)(nfl('Carson Wentz'), 'SB_CHAMP')).toBe(true) // LII, on injured reserve
    // The receiver, not the Ravens' cornerback of the same name.
    expect(nflFitsOn(BATCH_3)(nfl('Jimmy Smith'), 'BAL')).toBe(false)
  })

  it("takes the fourth batch's Eric Weddle on every board, folded into franchises", () => {
    expect(nflFitsOn(SHIPPED_DAY)(nfl('Eric Weddle'), 'BAL')).toBe(true)
    expect(nflFitsOn(BATCH_4)(nfl('Eric Weddle'), 'LAC')).toBe(true) // San Diego Chargers
    // LVI: back for the 2021 playoffs only, on the roster (LAR from 2019's games).
    expect(nflFitsOn(BATCH_4)(nfl('Eric Weddle'), 'SB_CHAMP')).toBe(true)
  })

  it("takes the fifth batch's added answers on every board", () => {
    // 2020: 7 games for Dallas, traded, then 7 for Detroit.
    expect(nflFitsOn(SHIPPED_DAY)(nfl('Everson Griffen'), 'DAL')).toBe(true)
    expect(nflFitsOn(BATCH_5)(nfl('Everson Griffen'), 'DET')).toBe(true)
    expect(nflFitsOn(BATCH_4)(nfl('Mac Jones'), 'JAX')).toBe(true)
    expect(nflFitsOn(BATCH_5)(nfl('Mac Jones'), 'SF')).toBe(true)
    // 2021: 6 games for Pittsburgh, traded, then 9 for Kansas City.
    expect(nflFitsOn(BATCH_5)(nfl('Melvin Ingram'), 'KC')).toBe(true)
    expect(nflFitsOn(BATCH_5)(nfl('Melvin Ingram'), 'LAC')).toBe(true)
  })

  it("takes Faceoff's third batch's added answers on every board", () => {
    expect(nhlFitsOn(SHIPPED_DAY)(nhl('Dmitry Orlov'), 'SJS')).toBe(true)
    expect(nhlFitsOn(BATCH_3)(nhl('Al Iafrate'), 'WSH')).toBe(true)
    expect(nhlFitsOn(BATCH_2)(nhl('Olli Jokinen'), 'WPG')).toBe(true)
    expect(nhlFitsOn(BATCH_3)(nhl('Olli Jokinen'), 'ARI')).toBe(true) // Phoenix Coyotes
    expect(nhlFitsOn(BATCH_3)(nhl('Scott Mellanby'), 'WPG')).toBe(true) // Atlanta Thrashers
    expect(nhlFitsOn(BATCH_3)(nhl('Scott Mellanby'), 'FLA')).toBe(true)
  })
})
