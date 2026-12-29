/**
 * A grid page's stylesheet, under the game's own class prefix.
 * @param {{ classPrefix: string, smallNamesUpTo: number }} game
 */
export const gridCss = ({ classPrefix: p, smallNamesUpTo }) => `
@keyframes slideUp{from{transform:translateY(16px);opacity:0}to{transform:translateY(0);opacity:1}}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes confetti{0%{transform:translateY(0) rotate(0deg);opacity:1}100%{transform:translateY(130px) rotate(720deg);opacity:0}}
@keyframes cellReveal{0%{transform:scale(0.85);opacity:0}100%{transform:scale(1);opacity:1}}
.${p}-grid{display:grid;grid-template-columns:90px repeat(3,110px);grid-template-rows:70px repeat(3,100px);gap:4px;padding:0 12px;margin-inline:auto}
.${p}-head{padding:4px 6px}
.${p}-cell{padding:6px}
.${p}-name{font-size:11px}
/* Phones: cells shrink (to 64px, never under a 44px target) rather than
   overflow; slim side padding leaves the longest labels and names room, and
   the header row grows for a two-line label. */
@media(max-width:480px){.${p}-grid{grid-template-columns:72px repeat(3,minmax(64px,88px));grid-template-rows:minmax(60px,auto) repeat(3,86px)}.${p}-head{padding:4px 2px}.${p}-cell{padding:6px 2px}}
/* Narrower than the 372px phone grid (320-371px): slimmer gutters. */
@media(max-width:371px){.${p}-grid{padding:0 6px;gap:3px}}
/* Where the longest surnames need it, smaller names (the very longest still
   break mid-word at 320px). */
@media(max-width:${smallNamesUpTo}px){.${p}-name{font-size:10px}}
@media(min-width:700px) and (min-height:760px){.${p}-grid{grid-template-columns:100px repeat(3,128px);grid-template-rows:78px repeat(3,116px)}}
.${p}-opt:hover{background:var(--surface-gold)}
.${p}-opt[role="button"]:focus-visible{outline-offset:-3px}
.${p}-search:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
`
