import { createNameSearch } from './search.js'

// Faceoff and Gridiron's burst; Knockout brings its own.
const CONFETTI = {
  colors: ['var(--success)', 'var(--gold)', 'var(--gold)', 'var(--danger)', 'var(--star)'],
  left: [20, 80], size: [5, 13], maxDelay: 600,
}

/**
 * One grid game, as GridGame plays it: what differs between Faceoff, Gridiron
 * and Knockout, plus what follows from their answers. Each page calls it once,
 * at module load, so every name is folded for searching only once.
 *
 * @param {object} config
 * @param {string} config.key - its key in games.js (route, saves, checkpoint)
 * @param {string} config.classPrefix - its CSS classes: `ko` → `.ko-grid`
 * @param {number} config.smallNamesUpTo - the widest screen (px) whose cells need 10px names
 * @param {string} config.emoji - in the share text
 * @param {string} config.league - "Search NHL player…"
 * @param {'player'|'fighter'} config.noun
 * @param {{ n: string, f: number }[]} config.answers - every answer, in the order a search lists ties
 * @param {Record<string, string[]>} config.aka - nicknames by name
 * @param {(date: string) => { rows: string[], cols: string[] }} config.getDailyPuzzle
 * @param {(date: string) => (answer: object, header: string) => boolean} config.fitsOn
 * @param {(answer: object) => number} config.scoreOf
 * @param {number} config.minQuery - the letters it takes to start a search
 * @param {(header: string) => string} config.labelOf
 * @param {(header: string) => string} [config.colorOf]
 * @param {(header: string) => import('react').ReactNode} config.renderArt - a header's logo, icon or badge
 * @param {(answer: object) => import('react').ReactNode} [config.renderHint] - beside a match's name
 * @param {import('react').ComponentType} [config.Legend] - above the score
 * @param {import('react').ComponentType} config.SubmitButton - takes ref, pick and onSubmit
 * @param {{ won: string, lost: string, score: string }} config.result - the result card's wording
 * @param {typeof CONFETTI} [config.confetti]
 * @param {(cellMax: number) => import('react').ReactNode} config.howTo
 */
export function defineGridGame(config) {
  const { key, answers, aka, scoreOf } = config
  return {
    colorOf: () => 'var(--gold)',
    confetti: CONFETTI,
    ...config,
    checkpointKey: `streakle-${key}`,
    answerByName: new Map(answers.map(a => [a.n, a])),
    search: createNameSearch(answers, aka),
    // The most one cell can score (the least famous answer's points). The
    // how-to quotes it rather than a board total: a board's best depends on
    // its cells.
    cellMax: Math.max(...answers.map(a => scoreOf(a))),
  }
}
