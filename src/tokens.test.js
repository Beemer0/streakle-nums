import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'

// Colours are CSS custom properties (index.css), so a hex alpha suffix on one
// — `${GOLD}33`, 'var(--gold)40' — is invalid CSS the browser silently drops.
const SRC = new URL('.', import.meta.url)
const css = readFileSync(new URL('index.css', SRC), 'utf8')
// Every shipped source file, folders included: not index.css (it defines the
// tokens), tests or fixtures.
const shipped = readdirSync(SRC, { recursive: true })
  .map(f => f.replaceAll('\\', '/'))
  .filter(f => /\.(jsx?|css)$/.test(f) && !/\.test\.|^test-setup|fixtures\/|^index\.css$/.test(f))
  .map(f => [f, readFileSync(new URL(f, SRC), 'utf8')])
const sources = shipped.filter(([f]) => !f.endsWith('.css'))
// Colours that belong to one file: each game's own (the registry is where
// they are defined) and Google's logo, whose colours its brand rules fix.
const OWN_COLOURS = ['games.js', 'LoginPage.jsx']

describe('design tokens', () => {
  it('are never given a hex alpha suffix', () => {
    const bad = /var\(--[a-z0-9-]+\)[0-9a-fA-F]{2}\b|\$\{(GOLD|CARD|BORDER|INK|MUTED)\}[0-9a-fA-F]{2}\b|\b(GOLD|CARD|BORDER|INK|MUTED)\s*\+\s*['"`][0-9a-fA-F]{2}\b/
    for (const text of ['var(--gold)40', '${GOLD}33', "GOLD + '33'"]) expect(text).toMatch(bad)
    expect(sources.filter(([, text]) => bad.test(text)).map(([f]) => f)).toEqual([])
  })

  it('are used for every colour: no raw hex or rgb() outside index.css', () => {
    // Pure black shadows and white glints may stay.
    const raw = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?![\w-])|\brgba?\(\s*(?!0\s*,\s*0\s*,\s*0\b|0 0 0\b|255\s*,\s*255\s*,\s*255\b)\d[^)]*\)/gi
    expect(shipped.length).toBeGreaterThan(60)
    const found = shipped
      .filter(([f]) => !OWN_COLOURS.includes(f))
      .flatMap(([f, text]) => (text.match(raw) ?? []).map(colour => `${f}: ${colour}`))
    expect(found).toEqual([])
  })

  it('are all defined, in index.css or by the component that uses them', () => {
    // A component may define a local size/colour variable in its <style>
    // block (`.wd-board{--wd-tile:52px}`) or inline style (`'--sc-cell': …`);
    // only that same file may then use it.
    const definedIn = (text) => new Set([...text.matchAll(/['"]?(--[a-z0-9-]+)['"]?\s*:/g)].map(m => m[1]))
    const global = definedIn(css)
    const missing = sources.flatMap(([file, text]) => {
      const local = definedIn(text)
      return [...text.matchAll(/var\((--[a-z0-9-]+)\)/g)]
        .map(m => m[1])
        .filter(t => !global.has(t) && !local.has(t))
        .map(t => `${file}: ${t}`)
    })
    expect([...new Set(missing)]).toEqual([])
  })
})
