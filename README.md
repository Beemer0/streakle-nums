# Streakle

Nine daily puzzle games at [playstreakle.com](https://playstreakle.com). Everyone
gets the same puzzles each day, every past day can be replayed from the archive,
and signed-in players build streaks.

| Game | What you do |
| --- | --- |
| Faceoff, Gridiron, Knockout | Fill a 3×3 grid with NHL players, NFL players or MMA fighters who fit each row and column |
| Words | Guess the five-letter word in six tries |
| Link | Find four groups of four connected words |
| Weave | Swap letter tiles until six crossing words read correctly |
| Scramble | Find six crossing words in one set of seven letters |
| Nums | Swap numbers until every full row and column holds 1 to 7 |
| Mines | Clear three minesweeper boards that never need a guess |

There are also two private pools for friends: a finished World Cup 2026 bracket
(`/bracket`) and UFC pick'em (`/octagon`).

## Stack

React 19, React Router 7 and Vite 8, with plain inline styles on CSS custom
properties. Supabase handles Google sign-in and stores results. Vercel hosts the
site. Puzzles are generated in the browser from the date, so there is no server
of our own.

## Running it

You need Node 22.18 or later (22 or 24).

```sh
npm install
npm run dev
```

Signing in and saving results need a Supabase project. Put its URL and public
(anon) key in `.env.local`:

```sh
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
```

`supabase/core.sql` holds the accounts and results schema, `supabase/schema.sql`
the bracket pool and `supabase/octagon.sql` the UFC pool.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm test` | Unit and component tests (Vitest) |
| `npm run test:coverage` | The same, with the coverage thresholds the deploy enforces |
| `npm run lint` | ESLint |
| `npm run check` | Replays every game's puzzles for years ahead and fails on a broken, repeated or slow one |
| `npm run build` | Production build, plus a prerendered page head for each public route |
| `npm run verify` | Everything a deploy must pass: lint, coverage, puzzle checks, build |
| `bash scripts/check-deploy.sh` | Checks routes, headers and static files on the live site after a deploy |

## Deploying

Vercel deploys `master` on every push, and runs `npm run verify` as its build. If
anything fails, the previous version stays live.

## Changing puzzles

A past day's puzzle must never change: players have already played it, and the
archive replays it. The generators and answer data are pinned by tests, and any
change to them takes effect from a future date. Read the game's section in
[CLAUDE.md](CLAUDE.md) before you touch one. It is the full guide to the code:
how each game works, the design tokens, accessibility rules, the database and
the open items.
