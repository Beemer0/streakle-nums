import { useState, useRef, useEffect, useMemo, Fragment } from "react";
import Archive from './Archive'
import GameShell from "./GameShell";
import DateLine from "./DateLine";
import ResultCard from './ResultCard';
import { saveResult } from './saveResult';
import { useStreak } from './useStreak';
import { useBoardDate } from './useBoardDate';
import { clickableProps } from './a11y';
import { useSeo, PAGE_SEO } from './seo';
import { slotHoldsLaterDay, TAKEN_OVER } from './checkpointSlot';
import { useOtherTab } from './useOtherTab';
import { getDailyPuzzle } from './link/schedule';
import { dealWords } from './link/deal';
import { useAnnouncer } from './useAnnouncer';

function formatDate(dateStr) {
  let d = new Date();
  if (dateStr) { const [y,m,day] = dateStr.split('-').map(Number); d = new Date(y, m-1, day); }
  return d.toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });
}

// A group's colour comes from its place in the puzzle: categories run from
// easiest to trickiest (🟨 🟩 🟦 🟪 in How to play). Dark letters on all four.
const TIER = ['var(--link-1)', 'var(--link-2)', 'var(--link-3)', 'var(--link-4)'];
const TILE_GAP = 8;
const COLS = 4;
const LIVES = 4;
const CHECKPOINT_KEY = 'streakle-link';
// Room between a tile's 2px border and its word, each side.
const TILE_PAD_X = 1;

// ── Fitting a word to its tile. A tile is a quarter of the board, so on a
// phone a long word (ATTENBOROUGH, WHEELBARROW) is wider than its tile at the
// size it gets on a wide screen. Each word shrinks just enough to fit on one
// line, never below MIN_WORD_PX; the few that still don't fit (on a 320px
// screen) break onto a second line at a clean join (ATTEN-BOROUGH) rather
// than spill past the tile.
const MIN_WORD_PX = 9;

// DM Sans 700 advance widths (em) of A–Z at the optical sizes the tiles use
// (9–14px, where the letters are a little wider than at large sizes), rounded
// up, so a word's width is known before it is laid out. Any other character
// counts as wide as a W.
const GLYPH_EM = {
  A: 0.72, B: 0.65, C: 0.74, D: 0.71, E: 0.6, F: 0.57, G: 0.79, H: 0.73, I: 0.29,
  J: 0.56, K: 0.67, L: 0.57, M: 0.89, N: 0.74, O: 0.79, P: 0.63, Q: 0.79, R: 0.64,
  S: 0.62, T: 0.61, U: 0.69, V: 0.71, W: 1.03, X: 0.68, Y: 0.64, Z: 0.6,
};
const WIDEST_GLYPH_EM = GLYPH_EM.W;
const textEm = (text) => [...text].reduce((em, ch) => em + (GLYPH_EM[ch] ?? WIDEST_GLYPH_EM), 0);

// The size a word gets with room to spare (the size every word had before
// tiles fitted their words), and the size that fits its longest run between
// spaces to its tile: the tile is a size container, so 1cqi is 1% of the
// width inside its padding.
const roomyWordPx = (word) => word.length > 8 ? 10 : word.length > 6 ? 12 : 14;
const fittedWordSize = (word) => {
  const widestRunEm = Math.max(...word.split(' ').map(textEm));
  const fitCqi = Math.floor(10000 / widestRunEm) / 100;
  return `clamp(${MIN_WORD_PX}px, ${fitCqi}cqi, ${roomyWordPx(word)}px)`;
};

// Where a long run may break if it has to: the join of two consonants
// nearest its middle (by width) that aren't one sound or a pair that opens
// syllables (TH, ST…), else a vowel–consonant–vowel join, keeping 3+ letters
// on each side (WHEEL-BARROW, COPPER-FIELD). -1: nowhere. Only a run wider
// than BREAKABLE_RUN_EM gets one: a tile on a 320px screen holds 62px of text,
// 6.9em at MIN_WORD_PX, so anything narrower always fits on one line.
const BREAKABLE_RUN_EM = 6.5;
const MIN_PART_LETTERS = 3;
const VOWEL = /[AEIOUY]/;
const isVowel = (ch) => ch !== undefined && VOWEL.test(ch);
const isConsonant = (ch) => ch !== undefined && /[A-Z]/.test(ch) && !VOWEL.test(ch);
const KEEP_TOGETHER = new Set(['CH', 'CK', 'GH', 'NG', 'PH', 'QU', 'SH', 'TH', 'WH',
  'BL', 'BR', 'CL', 'CR', 'DR', 'FL', 'FR', 'GL', 'GR', 'PL', 'PR', 'SC', 'SK', 'SL',
  'SM', 'SN', 'SP', 'ST', 'SW', 'TR', 'TW', 'WR']);
function breakIndex(run) {
  const runEm = textEm(run);
  if (runEm <= BREAKABLE_RUN_EM) return -1;
  const half = runEm / 2;
  let best = null;
  for (let i = MIN_PART_LETTERS; i <= run.length - MIN_PART_LETTERS; i++) {
    const [before, after, next] = [run[i - 1], run[i], run[i + 1]];
    const rank = isConsonant(before) && isConsonant(after) && !KEEP_TOGETHER.has(before + after) ? 0
      : isVowel(before) && isConsonant(after) && isVowel(next) ? 1 : null;
    if (rank === null) continue;
    const offMiddle = Math.abs(textEm(run.slice(0, i)) - half);
    if (!best || rank < best.rank || (rank === best.rank && offMiddle < best.offMiddle)) best = { i, rank, offMiddle };
  }
  return best ? best.i : -1;
}

// A word tile's box (the grid tile and its flying copy): a size container
// whose font size is the roomy one, so a browser without container units
// (which drops the fitted size) shows the word as before.
const wordBoxStyle = (word) => ({
  containerType: 'inline-size',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontSize: roomyWordPx(word), fontWeight: 700, textAlign: 'center',
  padding: `0 ${TILE_PAD_X}px`,
});

// The word inside it. A long run carries a soft hyphen at its break point,
// shown (as a hyphen) only if the run breaks there. The hyphen is the
// .lk-shy marker's generated content, so the tile's text (and, with the
// marker aria-hidden, its name) stays exactly the word. Anything that still
// can't fit breaks at the last letter that does.
function TileWord({ word }) {
  const runs = word.split(' ').map(run => ({ run, at: breakIndex(run) }));
  const text = runs.every(({ at }) => at < 0) ? word : runs.map(({ run, at }, r) => (
    <Fragment key={r}>
      {r > 0 && ' '}
      {at < 0 ? run : <>{run.slice(0, at)}<span className="lk-shy" aria-hidden="true" />{run.slice(at)}</>}
    </Fragment>
  ));
  return (
    <span style={{ fontSize: fittedWordSize(word), maxWidth: '100%', overflowWrap: 'anywhere', textWrap: 'balance' }}>
      {text}
    </span>
  );
}

// Screen-reader wording for what's left, e.g. "2 lives left".
const livesLeftText = (n) => n === 0 ? 'no lives left' : `${n} ${n === 1 ? 'life' : 'lives'} left`;

// A found group's message waits this long after the focus move that comes
// with it: screen readers cut off a live message that arrives together with a
// focus change, but queue one that arrives once the focus speech has begun.
const ANNOUNCE_AFTER_FOCUS_MS = 200;

// Focus the player can no longer use: on <body>, on a control that was
// removed or disabled, or on a word the end of the game made plain text.
// Anywhere else (a header button, the open Archive) the player put it there,
// so it stays.
function focusDropped() {
  const el = document.activeElement;
  return !el || el === document.body || !el.isConnected || el.disabled || el.matches('div:not([tabindex])');
}

// A wrong four as it is remembered: its words, sorted, so the same four in any
// order is the same guess.
const guessKey = (words) => [...words].sort().join('|');

// ── Today's checkpoint: the solved groups (in solve order), lives left, each
// guess's outcome (true = a group found) and the wrong fours, so a reload can
// never refund a life, revive a finished puzzle or charge for a repeat.
// won/gameOver are derived. Archive replays never touch it.
// The puzzle a checkpoint belongs to: `solved` holds category indices, so a
// same-day bank edit (a new puzzle shifts the daily pick, a fixed word or
// reordered group changes it) gives a different signature and the old
// progress is dropped rather than replayed onto another puzzle.
const puzzleSig = (puzzle) => puzzle.categories.map(c => `${c.label}:${c.words.join(',')}`).join('|');

// The checkpoint's wrong fours: each one four different words of this puzzle
// in key form, none twice, and no more than the lives lost (a checkpoint
// saved before they were kept has none for its earlier misses).
function validWrongGuesses(wrong, puzzle, livesLost) {
  if (!Array.isArray(wrong) || wrong.length > livesLost || new Set(wrong).size !== wrong.length) return false;
  const words = puzzle.categories.flatMap(c => c.words);
  return wrong.every(key => {
    if (typeof key !== 'string') return false;
    const four = key.split('|');
    return four.length === 4 && new Set(four).size === 4 && four.every(w => words.includes(w)) && guessKey(four) === key;
  });
}

function readCheckpoint(date, puzzle) {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const cp = JSON.parse(raw);
    if (!cp || cp.v !== 1 || cp.date !== date || cp.sig !== puzzleSig(puzzle)) return null;
    const groups = puzzle.categories.length;
    const { solved, lives, history, wrong = [] } = cp;
    if (!Array.isArray(solved) || !Array.isArray(history) || !Number.isInteger(lives)) return null;
    if (lives < 0 || lives > LIVES || solved.length > groups || new Set(solved).size !== solved.length) return null;
    if (!solved.every(i => Number.isInteger(i) && i >= 0 && i < groups)) return null;
    if (!history.every(g => typeof g === 'boolean')) return null;
    // Every right guess is a solved group, every wrong one cost a life, and
    // nothing follows the guess that ended the game.
    const right = history.filter(Boolean).length;
    if (right !== solved.length || history.length - right !== LIVES - lives) return null;
    const won = solved.length === groups;
    if (won && lives === 0) return null;
    if ((won || lives === 0) && history[history.length - 1] !== won) return null;
    if (!validWrongGuesses(wrong, puzzle, LIVES - lives)) return null;
    return { solved, lives, guessHistory: history.map(correct => ({ correct })), wrong };
  } catch { return null; }
}

// One slot for every tab. A tab left open since an earlier day keeps the board
// it was dealt, so its next guess must not overwrite a later day's checkpoint:
// today's board would reload fresh, refunding lives or wiping a finish.
function writeCheckpoint(date, puzzle, { solved, lives, guessHistory, wrong }) {
  try {
    if (slotHoldsLaterDay(CHECKPOINT_KEY, date)) return;
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify({ v: 1, date, sig: puzzleSig(puzzle), solved, lives, history: guessHistory.map(g => g.correct), wrong }));
  } catch { /* storage unavailable */ }
}

const css = `
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes pop{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes revealRow{0%{transform:scaleY(0);opacity:0}100%{transform:scaleY(1);opacity:1}}
@keyframes lkToastIn{from{transform:translate(-50%,16px);opacity:0}to{transform:translate(-50%,0);opacity:1}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes confetti{0%{transform:translateY(0) rotate(0deg);opacity:1}100%{transform:translateY(120px) rotate(720deg);opacity:0}}
.lk-shy::before{content:"\\00AD"}
`;

// One word of a solved group flipping from its grid spot (fromX/fromY, px
// from the board's top-left) into the solved row (toX/toY), staggered by delay.
function FlyingTile({ word, fromX, fromY, toX, toY, delay, color }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.animate([
      { transform: `translate(${fromX}px,${fromY}px) rotateY(0deg) scale(1)`, offset: 0 },
      { transform: `translate(${fromX}px,${fromY}px) rotateY(90deg) scale(0.85)`, offset: 0.3 },
      { transform: `translate(${toX}px,${toY}px) rotateY(-90deg) scale(0.85)`, offset: 0.6 },
      { transform: `translate(${toX}px,${toY}px) rotateY(0deg) scale(1)`, offset: 1 },
    ], { duration: reduced ? 0 : 700, delay: reduced ? 0 : delay, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' });
  }, [fromX, fromY, toX, toY, delay]);

  return (
    <div ref={ref} aria-hidden="true" style={{
      ...wordBoxStyle(word),
      position: 'absolute', left: 0, top: 0,
      transform: `translate(${fromX}px,${fromY}px)`,
      width: '23%', height: 56,
      background: color, borderRadius: 8,
      color: 'var(--bg)',
      pointerEvents: 'none', zIndex: 20,
      boxShadow: '0 4px 20px rgba(0,0,0,0.45)',
      willChange: 'transform',
      perspective: '400px', transformStyle: 'preserve-3d',
    }}><TileWord word={word} /></div>
  );
}

export default function GridGame() {
  const { streak } = useStreak('link');
  useSeo(PAGE_SEO.link)
  const [showArchive, setShowArchive] = useState(false)
  const { seedDate, isToday, boardKey, selectDate } = useBoardDate()
  const howTo = (
    <>
      Find 4 groups of 4 words that share something in common.<br /><br />
      Select 4 words and tap <b>Submit</b>. Each correct group flies into place.<br /><br />
      🟨 Easiest → 🟩 → 🟦 → 🟪 Trickiest<br /><br />
      You have <b>4 lives</b>. Watch out for words that seem to fit multiple groups!
    </>
  )

  return (
    <GameShell game="link" date={<DateLine date={formatDate(seedDate)} streak={isToday ? streak : 0} />} howTo={howTo} onArchive={() => setShowArchive(true)}>
      <style>{css}</style>


      {/* Keyed by date: picking a puzzle in the Archive starts a fresh board. */}
      <LinkBoard key={boardKey} seedDate={seedDate} isToday={isToday} />


      {showArchive && (
        <Archive
          game="link"
          onSelectDate={selectDate}
          onClose={() => setShowArchive(false)}
        />
      )}
    </GameShell>
  );
}

// isToday: the live board, not an Archive replay (replays never save).
function LinkBoard({ seedDate, isToday }) {
  const puzzle = useMemo(() => {
    const p = getDailyPuzzle(seedDate)
    return { ...p, shuffled: dealWords(p.categories.flatMap(c => c.words), seedDate) }
  }, [seedDate])

  // Today's board resumes from its checkpoint (never an Archive replay).
  const [restored] = useState(() => isToday ? readCheckpoint(seedDate, puzzle) : null);
  const [selected, setSelected] = useState([]);
  const [solved, setSolved] = useState(restored?.solved ?? []);
  const [lives, setLives] = useState(restored?.lives ?? LIVES);
  const [gameOver, setGameOver] = useState(restored?.lives === 0);
  const [won, setWon] = useState(restored?.solved.length === puzzle.categories.length);
  const [shakeWords, setShakeWords] = useState([]);
  const [message, setMessage] = useState(null);
  const [guessHistory, setGuessHistory] = useState(restored?.guessHistory ?? []);
  const [confetti, setConfetti] = useState([]);
  const [oneAway, setOneAway] = useState(false);
  const [flyingTiles, setFlyingTiles] = useState([]);
  const [animating, setAnimating] = useState(false);
  const [hiddenWords, setHiddenWords] = useState([]);
  // The wrong fours tried so far (guessKey form): trying one again is free.
  const wrongGuesses = useRef(restored?.wrong ?? []);
  const messageTimer = useRef(null);

  const gridRef = useRef(null);
  const solvedRef = useRef(null);
  const wordRefs = useRef({});
  const solvedRef2 = useRef([]);
  const resultRef = useRef(null);
  const refocusBoard = useRef(false);
  // A found group's message ({ text }, so the same words twice are still two),
  // said a beat after its focus move (effect below).
  const [landedNote, setLandedNote] = useState(null);
  const [announceNow, liveRegion] = useAnnouncer();
  // Every message replaces a found group's that is still waiting.
  const announce = (text) => { setLandedNote(null); announceNow(text); };

  useEffect(() => { solvedRef2.current = solved; }, [solved]);

  const solvedWords = solved.flatMap(i => puzzle.categories[i].words);
  const remaining = puzzle.shuffled.filter(w => !solvedWords.includes(w));
  // No guesses: the game is over, a group is flying in, or the last life is
  // gone and the game-over card is on its way (a tap then would cost a fifth).
  const inert = gameOver || won || animating || lives <= 0;
  const ended = won || gameOver;
  const firstWord = remaining[0];

  // A found group takes its tiles and leaves Submit disabled, so focus would
  // drop to <body>: put it on the first word left (unless the player has
  // already moved it somewhere else).
  useEffect(() => {
    if (!refocusBoard.current) return;
    refocusBoard.current = false;
    if (focusDropped()) wordRefs.current[firstWord]?.focus();
  }, [solved, firstWord]);

  // Finishing unmounts the board's controls; move focus to the result (not
  // when a finished day is restored on load, nor away from wherever the
  // player went while the last group flew in or the game-over card was due).
  const wasEnded = useRef(ended);
  useEffect(() => {
    if (ended && !wasEnded.current && focusDropped()) resultRef.current?.focus();
    wasEnded.current = ended;
  }, [ended]);

  // Say which group landed a beat after the effects above moved focus.
  useEffect(() => {
    if (!landedNote) return;
    const id = setTimeout(() => announceNow(landedNote.text), ANNOUNCE_AFTER_FOCUS_MS);
    return () => clearTimeout(id);
  }, [landedNote, announceNow]);

  const toggleWord = (word) => {
    if (inert) return;
    if (selected.includes(word)) {
      setSelected(s => s.filter(w => w !== word));
      announce(`${word} deselected, ${selected.length - 1} of 4`);
    } else if (selected.length < 4) {
      setSelected(s => [...s, word]);
      const count = selected.length + 1;
      announce(`${word} selected, ${count} of 4${count === 4 ? ', ready to submit' : ''}`);
    } else {
      announce('4 already selected. Deselect one first.');
    }
  };

  const clearSelection = () => {
    if (selected.length) announce('Selection cleared');
    setSelected([]);
  };

  // A found group has landed: once focus has moved (to the first word left,
  // or to the result card at the end), say which group, and what's left.
  const groupLanded = (cat, nextSolved) => {
    const left = puzzle.categories.length - nextSolved.length;
    setLandedNote({ text: left === 0
      ? `Solved: ${cat.label}. Puzzle complete!`
      : `Solved: ${cat.label}. ${left} ${left === 1 ? 'group' : 'groups'} left.` });
    refocusBoard.current = left > 0;
  };

  // Each message gets its full time: an earlier one's timer can't clear it.
  const showMsg = (msg, dur = 1800) => {
    clearTimeout(messageTimer.current);
    setMessage(msg);
    messageTimer.current = setTimeout(() => setMessage(null), dur);
  };

  const spawnConfetti = () => {
    const items = Array.from({ length: 30 }, (_, i) => ({
      id: i, x: 20 + Math.random() * 60, delay: Math.random() * 600,
      color: [...TIER, 'var(--ink)'][i % 5],
      size: 5 + Math.random() * 8
    }));
    setConfetti(items);
    setTimeout(() => setConfetti([]), 1600);
  };

  // Records a guess on today's board. Called after that guess's saveResult,
  // which queues the result on disk synchronously (before its first await),
  // so the result is queued before the checkpoint records the finish.
  const checkpoint = (next) => {
    if (!isToday) return;
    writeCheckpoint(seedDate, puzzle, next);
    noteWrite();
  };

  const { tookOver, noteWrite } = useOtherTab({
    slot: CHECKPOINT_KEY,
    isToday,
    isInPlay: () => !inert,
    read: () => readCheckpoint(seedDate, puzzle),
    show: (theirs) => {
      const isOver = theirs.lives === 0 || theirs.solved.length === puzzle.categories.length;
      setSolved(theirs.solved);
      setLives(theirs.lives);
      setGuessHistory(theirs.guessHistory);
      wrongGuesses.current = theirs.wrong;
      setWon(isOver && theirs.lives > 0);
      setGameOver(theirs.lives === 0);
      setSelected([]);
      setOneAway(false);
      showMsg(TAKEN_OVER);
      // Said after focus moves, as when a group lands: Submit is off again,
      // and the tile that had focus may be gone.
      setLandedNote({ text: TAKEN_OVER });
      refocusBoard.current = !isOver;
    },
  });

  const handleSubmit = () => {
    if (selected.length !== 4 || inert || tookOver()) return;

    const catIdx = puzzle.categories.findIndex((c, i) =>
      !solvedRef2.current.includes(i) && selected.every(w => c.words.includes(w))
    );

    if (catIdx !== -1) {
      const cat = puzzle.categories[catIdx];
      const container = gridRef.current;

      // The group counts now, not when its fly-in lands: save (the result is
      // queued on disk at once) then checkpoint here, so a reload mid-flight
      // keeps the group and the day's result.
      const nextSolved = [...solved, catIdx];
      if (nextSolved.length === 4 && isToday) saveResult({ game: 'link', puzzleDate: seedDate, completed: true });
      checkpoint({ solved: nextSolved, lives, guessHistory: [...guessHistory, { correct: true }], wrong: wrongGuesses.current });

      if (!container) {
        setSolved(prev => {
          const ns = [...prev, catIdx];
          if (ns.length === 4) { setWon(true); spawnConfetti(); }
          else showMsg(`✅ ${cat.label}!`);
          return ns;
        });
        setGuessHistory(h => [...h, { correct: true }]);
        setSelected([]);
        groupLanded(cat, nextSolved);
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const solvedHeight = solvedRef2.current.length * 62;
      const toY = solvedHeight;

      const tiles = selected.map((word, ti) => {
        const el = wordRefs.current[word];
        const fromRect = el?.getBoundingClientRect();
        const fromX = fromRect ? fromRect.left - containerRect.left : 0;
        const fromY = fromRect ? fromRect.top - containerRect.top : 0;
        const toX = ti * (containerRect.width / 4);
        return { word, fromX, fromY, toX, toY, delay: ti * 60, color: TIER[catIdx] };
      });

      setHiddenWords([...selected]);
      setFlyingTiles(tiles);
      setAnimating(true);
      setSelected([]);

      setTimeout(() => {
        setFlyingTiles([]);
        setHiddenWords([]);
        setAnimating(false);
        setGuessHistory(h => [...h, { correct: true }]);
        setSolved(prev => {
          const ns = [...prev, catIdx];
          if (ns.length === 4) { setWon(true); spawnConfetti(); }
          else showMsg(`✅ ${cat.label}!`);
          return ns;
        });
        groupLanded(cat, nextSolved);
      }, 700 + 3 * 60 + 100);
    } else {
      // The same wrong four again (Submit tapped twice, or the words picked
      // in another order): say so, keep the hand, charge nothing.
      const key = guessKey(selected);
      if (wrongGuesses.current.includes(key)) {
        setOneAway(false);
        showMsg('Already guessed!');
        announce(`Already guessed, ${livesLeftText(lives)}.`);
        return;
      }
      const nextWrong = [...wrongGuesses.current, key];
      wrongGuesses.current = nextWrong;

      const bestMatch = puzzle.categories
        .filter((_, i) => !solvedRef2.current.includes(i))
        .map(c => selected.filter(w => c.words.includes(w)).length)
        .reduce((a, b) => Math.max(a, b), 0);

      setGuessHistory(h => [...h, { correct: false }]);
      setShakeWords([...selected]);
      setTimeout(() => setShakeWords([]), 500);

      const newLives = lives - 1;
      setLives(newLives);

      if (bestMatch === 3) { setOneAway(true); showMsg("One away! 👀", 2000); }
      else { setOneAway(false); showMsg("Not quite! Try again."); }
      announce(`${bestMatch === 3 ? 'One away' : 'Not quite'}, ${livesLeftText(newLives)}.`);

      if (newLives === 0) { if (isToday) saveResult({ game: 'link', puzzleDate: seedDate, completed: false }); setTimeout(() => setGameOver(true), 600); }
      checkpoint({ solved, lives: newLives, guessHistory: [...guessHistory, { correct: false }], wrong: nextWrong });
    }
  };

  const buildShareText = () => {
    const lines = guessHistory.map(g => g.correct ? '🟩🟩🟩🟩' : '🟥🟥🟥🟥');
    const result = won ? `Solved in ${guessHistory.length} guess${guessHistory.length !== 1 ? 'es' : ''}!` : `Could not solve today's Link`;
    return `LINK by Streakle 🔥 — ${formatDate(seedDate)}\n${result}\n${lines.join('\n')}\n\nPlay at: playstreakle.com/link`;
  };

  return (
    <>
      {liveRegion}
      {confetti.map(c => (
        <div key={c.id} style={{ position: 'fixed', left: `${c.x}%`, top: '30%', width: c.size, height: c.size, background: c.color, borderRadius: c.size > 10 ? '50%' : 2, animation: `confetti 1.3s ${c.delay}ms ease forwards`, pointerEvents: 'none', zIndex: 100 }} />
      ))}

      <div role="img" aria-label={`${lives} of ${LIVES} lives left`} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} style={{ width: 14, height: 14, borderRadius: '50%', background: i < lives ? 'var(--gold)' : 'var(--border-strong)', transition: 'background 0.3s' }} />
        ))}
      </div>

      {/* Over the header's How to play and Archive on a phone: taps go through. */}
      {message && (
        <div style={{ position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 20px', fontSize: 14, fontWeight: 600, color: oneAway ? 'var(--gold)' : 'var(--ink)', zIndex: 50, animation: 'lkToastIn 0.3s ease', whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          {message}
        </div>
      )}

      <div ref={gridRef} style={{ position: 'relative', width: '100%', maxWidth: 500, padding: '0 12px', boxSizing: 'border-box' }}>
        <div ref={solvedRef} style={{ marginBottom: solved.length > 0 ? 6 : 0 }}>
          {solved.map(i => (
            <div key={i} style={{ background: TIER[i], borderRadius: 8, padding: '12px 16px', marginBottom: 6, textAlign: 'center', animation: restored?.solved.includes(i) ? 'none' : 'revealRow 0.35s ease' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(0,0,0,0.75)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>{puzzle.categories[i].label}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--bg)' }}>{puzzle.categories[i].words.join(', ')}</div>
            </div>
          ))}
        </div>

        {/* minmax(0, 1fr): a column never grows past its quarter for a long word. */}
        <div role="group" aria-label="Words" style={{ display: 'grid', gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`, gap: TILE_GAP, marginBottom: 16 }}>
          {remaining.map(word => {
            const isSel = selected.includes(word);
            const isShaking = shakeWords.includes(word);
            const isHidden = hiddenWords.includes(word);
            return (
              <div key={word} ref={el => wordRefs.current[word] = el} {...clickableProps(() => toggleWord(word), inert)} aria-pressed={inert ? undefined : isSel} style={{
                ...wordBoxStyle(word),
                // Filling its column; no min-height, so a word needing more
                // lines than the 5:3 shape holds grows the tile, not spills.
                width: '100%', aspectRatio: '5/3', background: isSel ? 'var(--gold)' : 'var(--surface)',
                border: `2px solid ${isSel ? 'var(--gold)' : 'var(--border)'}`,
                borderRadius: 8,
                color: isSel ? 'var(--bg)' : 'var(--ink)',
                cursor: inert ? 'default' : 'pointer',
                userSelect: 'none',
                transition: 'background 0.15s, border-color 0.15s',
                animation: isShaking ? 'shake 0.45s ease' : isSel ? 'pop 0.3s ease' : 'none',
                boxShadow: isSel ? '0 0 0 3px rgba(var(--gold-rgb),0.2)' : 'none',
                opacity: isHidden ? 0 : 1,
              }}>
                <TileWord word={word} />
              </div>
            );
          })}
        </div>

        {flyingTiles.map((ft, i) => (
          <FlyingTile key={`${ft.word}-${i}`} {...ft} />
        ))}
      </div>

      {!gameOver && !won && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
          <button type="button" onClick={clearSelection} disabled={animating} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--gold)', cursor: 'pointer', fontSize: 14, padding: '8px 20px', fontWeight: 600 }}>
            Deselect
          </button>
          <button type="button" onClick={handleSubmit} disabled={selected.length !== 4 || animating} style={{
            background: selected.length === 4 && !animating ? 'var(--gold)' : 'var(--surface)',
            border: 'none', borderRadius: 8,
            color: selected.length === 4 && !animating ? 'var(--bg)' : 'var(--faint)',
            cursor: selected.length === 4 && !animating ? 'pointer' : 'default',
            fontSize: 14, padding: '8px 28px', fontWeight: 700, transition: 'background 0.2s',
          }}>
            Submit
          </button>
        </div>
      )}

      {won && (
        <ResultCard ref={resultRef} game="link" outcome="won" title="🎉 Solved!" shareText={buildShareText}>
          <div className="rc-detail">{guessHistory.length} guess{guessHistory.length !== 1 ? 'es' : ''} · {lives} {lives === 1 ? 'life' : 'lives'} remaining</div>
        </ResultCard>
      )}

      {gameOver && !won && (
        <ResultCard ref={resultRef} game="link" outcome="lost" title="Game over!" shareText={buildShareText}>
          <div className="rc-detail" style={{ marginBottom: 10 }}>The categories were:</div>
          {puzzle.categories.map((cat, i) => !solved.includes(i) && (
            <div key={i} style={{ background: TIER[i], borderRadius: 8, padding: '8px 16px', marginBottom: 6, textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(0,0,0,0.75)', textTransform: 'uppercase' }}>{cat.label}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--bg)' }}>{cat.words.join(', ')}</div>
            </div>
          ))}
        </ResultCard>
      )}
    </>
  );
}