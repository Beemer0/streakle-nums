import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { PAGE_SEO, PRERENDERED } from './seo'
import { GAMES } from './games'

const at = (path) => new URL(`../${path}`, import.meta.url)
const html = readFileSync(at('index.html'), 'utf8')
const manifest = JSON.parse(readFileSync(at('public/manifest.webmanifest'), 'utf8'))
const sitemap = readFileSync(at('public/sitemap.xml'), 'utf8')

// Width and height from a PNG's header.
function pngSize(path) {
  const png = readFileSync(at(path))
  expect(png.subarray(1, 4).toString(), path).toBe('PNG')
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
}

describe('index.html', () => {
  it("describes the site as Home does (it is also the private pools' and the dev server's page)", () => {
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1]
    expect(description).toBe(PAGE_SEO.home.description)
    expect(GAMES).toHaveLength(9)
    expect(description).toContain('nine puzzle games')
  })

  it('links only icons that exist', () => {
    const icons = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map(m => m[1])
    expect(icons).toEqual(['/icon-192.png', '/favicon.svg', '/apple-touch-icon.png'])
    for (const icon of icons) expect(existsSync(at(`public${icon}`)), icon).toBe(true)
    expect(pngSize('public/apple-touch-icon.png')).toBe('180x180')
  })
})

describe('the web app manifest', () => {
  it('has 192 and 512 px icons at their stated sizes, and a maskable one', () => {
    const pngs = manifest.icons.filter(i => i.type === 'image/png')
    for (const { src, sizes } of pngs) expect(pngSize(`public${src}`), src).toBe(sizes)
    const sizesFor = (purpose) => pngs.filter(i => i.purpose === purpose).map(i => i.sizes)
    expect(sizesFor('any')).toEqual(['192x192', '512x512'])
    expect(sizesFor('maskable')).toEqual(['512x512'])
  })
})

describe('the sitemap', () => {
  it('lists every public page but the sign-in page, each with a date', () => {
    const paths = [...sitemap.matchAll(/<loc>https:\/\/playstreakle\.com([^<]*)<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)].map(m => m[1])
    expect(paths.sort()).toEqual(PRERENDERED.filter(k => k !== 'login').map(k => PAGE_SEO[k].path).sort())
  })
})
