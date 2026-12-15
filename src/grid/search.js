// The grid games' player search (Faceoff, Gridiron, Knockout). A search
// compares FOLDED names: lower case, no accents, and nothing but letters and
// digits, so "Selänne" finds Teemu Selanne, "tj watt" and "t.j.watt" find
// T.J. Watt, "bj penn" and "B.J. Penn" find BJ Penn, and a phone's curly
// apostrophe (O’Reilly) finds Ryan O'Reilly. Pure: each page builds its index
// once, at module load, and searches it on every keystroke.
//
// Folding drops the gaps between words, so the search also remembers where
// they were, to rank what a query finds:
//   1. matches that line up with the name's words: "matthews" is all of
//      Clay Matthews' surname, "bo " (a typed space ends the word) is all of
//      Bo Horvat's first name, "tj watt" lines up with T.J. Watt;
//   2. other matches at the start of a word: "matthews" also starts Matthew
//      Stafford, but runs on past "Matthew" into "Stafford" with no gap typed;
//   3. matches inside a word: "le" in Alexander Ovechkin.
// A match that starts inside a word AND runs on across a gap the query didn't
// type ("ryan" in Petr Yan, "eg" in Wayne Gretzky) is no match at all.

// Letters Unicode can't split into a base letter plus accents (NFKD leaves
// them whole), checked after lower-casing.
const LETTERS = {
  ł: 'l', ø: 'o', đ: 'd', ð: 'd', ħ: 'h', ı: 'i', ŧ: 't', ŋ: 'n', ĸ: 'k',
  ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th',
};
const LETTER_RE = new RegExp(`[${Object.keys(LETTERS).join('')}]`, 'gu');
const MARKS = /\p{M}/gu;
// Everything that isn't a letter or digit separates words: spaces, dots,
// hyphens, straight and curly apostrophes. Modifier letters (ʼ U+02BC, ʻ)
// are apostrophes in all but name, so they separate too. Captured, so a
// split keeps each gap between the words.
const SEPARATORS = /((?:[^\p{L}\p{N}]|\p{Lm})+)/u;
// A gap of apostrophes alone, which players type or leave out at will
// ("oreilly", "leveon", "ja'marr").
const APOSTROPHES = /^['‘’ʼʻ`′]+$/u;

/**
 * A name or query folded, and where its words met.
 * key: the folded text. cuts: where each word after the first starts in key.
 * loose: the cuts a player may leave out: an apostrophe, or the gap between
 * two initials ("T.J."). endsWord: the text ends with a separator ("bo ").
 */
function parse(text) {
  const parts = String(text ?? '')
    .toLowerCase()
    .normalize('NFKD') // not just NFD: also undoes full-width and other compatibility forms
    .replace(MARKS, '')
    .replace(LETTER_RE, c => LETTERS[c])
    .split(SEPARATORS);
  let key = '';
  let lastWord = '';
  const cuts = [];
  const loose = new Set();
  // Words sit at the even indexes, the gaps between them at the odd ones.
  for (let k = 0; k < parts.length; k += 2) {
    const word = parts[k];
    if (!word) continue;
    if (key) {
      cuts.push(key.length);
      if (APOSTROPHES.test(parts[k - 1]) || (word.length === 1 && lastWord.length === 1)) loose.add(key.length);
    }
    key += word;
    lastWord = word;
  }
  const endsWord = key !== '' && parts[parts.length - 1] === '';
  return { key, cuts, cutSet: new Set(cuts), loose, endsWord };
}

/** @param {string} text @returns {string} the folded name: "T.J. Watt" → "tjwatt" */
export function foldName(text) {
  return parse(text).key;
}

// How well a query matches a name (see the top of the file), best first.
const LINES_UP = 0;
const WORD_START = 1;
const INSIDE_WORD = 2;

// A nickname matches only from its start, and only once the query has this
// many letters or is the whole nickname ("ovi", "gsp", "dc"), so a short
// query doesn't drag in every "The …" nickname.
const MIN_NICKNAME_PREFIX = 4;

function toItem(entry, nicknames = []) {
  // "The Great One" is also found as "great one".
  const akas = nicknames.flatMap(nick =>
    (/^the\s/i.test(nick) ? [nick, nick.replace(/^the\s+/i, '')] : [nick]))
    .map(parse)
    .filter(aka => aka.key);
  return { entry, ...parse(entry.n), akas };
}

// The rank a nickname gives a query that starts it, or null: like a name's
// match at a word start, a typed end ("john ") must fall on a word end
// ("Johnny Hockey" doesn't line up with it).
function nicknameRank(item, q) {
  const len = q.key.length;
  let best = null;
  for (const aka of item.akas) {
    if (len < Math.min(MIN_NICKNAME_PREFIX, aka.key.length) || !aka.key.startsWith(q.key)) continue;
    if (!q.endsWord || len === aka.key.length || aka.cutSet.has(len)) return LINES_UP;
    best = WORD_START;
  }
  return best;
}

// Whether a match at `i` crosses only the name's gaps the query typed too
// (or a player may leave out).
function crossesTypedGaps(item, q, i) {
  const end = i + q.key.length;
  return item.cuts.every(cut => cut <= i || cut >= end || item.loose.has(cut) || q.cutSet.has(cut - i));
}

// Whether every gap the query typed falls on one of the name's (an initial's
// dot may fall anywhere: "b.j. penn" is BJ Penn).
function typedGapsInName(item, q, i) {
  return q.cuts.every(cut => q.loose.has(cut) || item.cutSet.has(cut + i));
}

// The rank of the match at `i`, or null if it is no match.
function rankAt(item, q, i) {
  const typed = crossesTypedGaps(item, q, i);
  if (i !== 0 && !item.cutSet.has(i)) return typed ? INSIDE_WORD : null;
  const end = i + q.key.length;
  const endsWhereTyped = !q.endsWord || end === item.key.length || item.cutSet.has(end);
  return typed && typedGapsInName(item, q, i) && endsWhereTyped ? LINES_UP : WORD_START;
}

// The best rank any match of `q` (already parsed) has in the item, or null.
function rankOf(item, q) {
  let best = nicknameRank(item, q);
  if (best === LINES_UP) return best;
  for (let i = item.key.indexOf(q.key); i !== -1; i = item.key.indexOf(q.key, i + 1)) {
    const rank = rankAt(item, q, i);
    if (rank === LINES_UP) return rank;
    if (rank !== null && (best === null || rank < best)) best = rank;
  }
  return best;
}

/**
 * A search over one game's answers, in the order the page lists ties.
 * @param {{ n: string }[]} entries answers (each `n` unique)
 * @param {Record<string, string[]>} [nicknamesByName] real name → nicknames
 */
export function createNameSearch(entries, nicknamesByName = {}) {
  const items = entries.map(entry => toItem(entry, nicknamesByName[entry.n]));
  const byName = new Map(items.map(item => [item.entry.n, item]));
  return {
    /**
     * The entries a query finds, best rank first (nicknames rank with the
     * names they line up with), each rank in entry order.
     * @param {string} query as typed
     * @param {{ exclude?: Set<string>, limit?: number }} [options] names to skip, most to return
     */
    find(query, { exclude, limit = Infinity } = {}) {
      const q = parse(query);
      if (!q.key) return [];
      const ranks = [[], [], []];
      for (const item of items) {
        if (exclude?.has(item.entry.n)) continue;
        const rank = rankOf(item, q);
        if (rank === null || ranks[rank].length >= limit) continue;
        ranks[rank].push(item.entry);
        if (rank === LINES_UP && ranks[rank].length >= limit) break;
      }
      return ranks.flat().slice(0, limit);
    },
    /** Whether `query` finds the answer called `name`. */
    matches(name, query) {
      const q = parse(query);
      if (!q.key) return false;
      return rankOf(byName.get(name) ?? toItem({ n: name }), q) !== null;
    },
  };
}
