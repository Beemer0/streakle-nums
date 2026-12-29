// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthContext } from './AuthContext'
import Privacy from './Privacy'

let host, root, store
beforeEach(async () => {
  store = {}
  vi.stubGlobal('localStorage', { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } })
  window.happyDOM.settings.handleDisabledFileLoadingAsSuccess = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => { root.render(<AuthContext.Provider value={{ user: null }}><Privacy /></AuthContext.Provider>) })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  document.querySelectorAll('script[src*="googlesyndication"]').forEach(s => s.remove())
  vi.unstubAllGlobals()
})

const english = () => host.querySelector('[lang="en"]#english')
const french = () => host.querySelector('[lang="fr"]#francais')
const headings = (part) => [...part.querySelectorAll('h3')].map(h => h.textContent)
const links = (part) => [...part.querySelectorAll('a')].map(a => a.getAttribute('href').replace('?hl=fr', ''))

describe('the privacy policy', () => {
  it('says the same in English and French: the same sections, services, links and list items', () => {
    const numbers = (part) => headings(part).map(h => h.split('.')[0])
    expect(numbers(english())).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 1)))
    expect(numbers(french())).toEqual(numbers(english()))
    expect(links(french())).toEqual(links(english()))
    expect(french().querySelectorAll('li').length).toBe(english().querySelectorAll('li').length)
    expect(host.querySelector('a[href="#francais"]')).not.toBeNull()
  })

  it('names every service that gets data, and none the site does not use', () => {
    for (const part of [english(), french()]) {
      for (const service of ['Supabase', 'Vercel', 'Google AdSense', 'ESPN', 'Flagcdn']) expect(part.textContent).toContain(service)
      expect(part.textContent).not.toMatch(/Stripe|subscription|abonnement|reminder|rappel/i)
    }
  })

  it('says ads stay off the sign-in page and the pools, as ads.js keeps them', () => {
    expect(english().textContent).toContain("We don't load ads on the sign-in page or in the pools.")
    expect(french().textContent).toContain('Nous ne chargeons aucune annonce sur la page de connexion ni dans les groupes de pronostics.')
  })

  it("gives the person in charge's title and contact, as Quebec's Law 25 asks", () => {
    expect(english().textContent).toContain('is the Owner of Streakle: lucaboemio@gmail.com')
    expect(french().textContent).toContain('est le propriétaire de Streakle : lucaboemio@gmail.com')
  })

  it('leaves the ad question to its own switch, not asked again in the footer', () => {
    expect(host.querySelector('.ad-setting')).not.toBeNull()
    expect(host.querySelector('.ad-ask')).toBeNull()
    expect(host.querySelector('footer a').getAttribute('href')).toBe('/privacy')
  })

  it('lets a visitor see and change their ad choice, in both languages at once', async () => {
    const statuses = () => [...host.querySelectorAll('[role="status"]')].map(s => s.textContent)
    expect(statuses()).toEqual(["Ads are off: you haven't chosen yet.", "Les annonces sont désactivées : vous n'avez pas encore choisi."])
    await act(async () => { french().querySelector('button').click() })
    expect(store['streakle-ads']).toBe('yes')
    expect(statuses()).toEqual(['Ads are on: you allowed them.', 'Les annonces sont activées : vous les avez acceptées.'])
  })
})
