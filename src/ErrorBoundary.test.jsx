// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import ErrorBoundary from './ErrorBoundary.jsx'

// The last resort around every route: a page that throws while rendering (or
// whose chunk never loads) leaves a way out instead of a blank screen.
let host, root, log
beforeEach(() => {
  log = vi.spyOn(console, 'error').mockImplementation(() => {}) // the boundary's own report
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host, { onCaughtError: () => {} }) // React's copy of it
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
})

const render = (page) => act(async () => { root.render(<ErrorBoundary>{page}</ErrorBoundary>) })
const Broken = ({ error }) => { throw error }
const reloadButton = () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Reload')
const homeLink = () => [...host.querySelectorAll('a')].find(a => a.textContent === 'Home')

describe('ErrorBoundary', () => {
  it('renders a healthy page untouched', async () => {
    await render(<><h1>Words</h1><p>Six guesses</p></>)
    expect(host.innerHTML).toBe('<h1>Words</h1><p>Six guesses</p>')
    expect(log).not.toHaveBeenCalled()
  })

  it('replaces a page that throws with a way out, and logs why', async () => {
    const error = new Error('no such cell')
    await render(<><p>Half a page</p><Broken error={error} /></>)
    expect(host.textContent).not.toContain('Half a page')
    expect(host.textContent).toContain('Something went wrong')
    expect(host.textContent).toContain('Reloading usually fixes it.')
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith('Render error caught by ErrorBoundary:', error, expect.objectContaining({ componentStack: expect.stringContaining('Broken') }))
  })

  it('catches a page that breaks after it has rendered', async () => {
    await render(<p>Fine so far</p>)
    await render(<Broken error={new Error('on the next move')} />)
    expect(host.textContent).toContain('Something went wrong')
  })

  // React.lazy keeps a failed import, so only a new page load can recover.
  it("catches a page whose chunk doesn't load, as after a deploy replaced it", async () => {
    const Page = lazy(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module')))
    await render(<Suspense fallback={<p>Loading</p>}><Page /></Suspense>)
    expect(host.textContent).not.toContain('Loading')
    expect(host.textContent).toContain('Something went wrong')
    expect(reloadButton()).toBeDefined()
  })

  it('reloads the page from Reload', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
    await render(<Broken error={new Error('x')} />)
    expect(reload).not.toHaveBeenCalled()
    await act(async () => { reloadButton().click() })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('offers Home as a real link, so a full page load leaves the broken app behind', async () => {
    await render(<Broken error={new Error('x')} />)
    expect(homeLink().getAttribute('href')).toBe('/')
  })

  // The page and whatever had focus in it are gone, so a screen reader hears
  // nothing unless the message is announced (WCAG 4.1.3).
  it('announces what happened, under the page heading and landmark every page has', async () => {
    await render(<Broken error={new Error('x')} />)
    const alert = host.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain('Something went wrong')
    expect(alert.textContent).toContain('Reloading usually fixes it.')
    expect(host.querySelector('main')?.contains(alert)).toBe(true)
    expect(host.querySelectorAll('h1')).toHaveLength(1)
    expect(host.querySelector('h1').textContent).toBe('Something went wrong')
  })
})
