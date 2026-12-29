import { describe, it, expect } from 'vitest'
import { hasAuthParams, scrubUrl, scrubAnalyticsEvent } from './analytics'

describe('hasAuthParams', () => {
  const has = (path) => hasAuthParams(new URL(path, 'https://playstreakle.com'))

  it.each([
    '/?code=abc-123', '/?error=access_denied', '/?utm_source=x&error_code=403', '/?error_description=Denied',
    '/#access_token=eyJ.a.b&token_type=bearer', '/#refresh_token=r1', '/#token_type=bearer&refresh_token=r1',
    '/#error=access_denied', '/#error_code=otp_expired', '/words#error_description=Email+link+is+invalid',
  ])('finds what sign-in came back with in %s', (path) => {
    expect(has(path)).toBe(true)
  })

  it.each(['/', '/#', '/words?utm_source=x', '/words#part', '/?q=access_token#google_vignette', '/#my_error=1'])(
    'finds nothing in %s', (path) => {
      expect(has(path)).toBe(false)
    })
})

describe('scrubUrl', () => {
  it('drops an implicit-flow token fragment', () => {
    expect(scrubUrl('https://playstreakle.com/#access_token=eyJ.a.b&refresh_token=r1&token_type=bearer'))
      .toBe('https://playstreakle.com/')
  })

  it("drops the PKCE callback's code and keeps the path and other params", () => {
    expect(scrubUrl('https://playstreakle.com/words?code=abc123&utm_source=x'))
      .toBe('https://playstreakle.com/words?utm_source=x')
  })

  it('drops OAuth error params', () => {
    expect(scrubUrl('https://playstreakle.com/?error=access_denied&error_code=403&error_description=Denied'))
      .toBe('https://playstreakle.com/')
  })

  it('leaves an ordinary page URL alone', () => {
    expect(scrubUrl('https://playstreakle.com/mines')).toBe('https://playstreakle.com/mines')
  })

  it('leaves a query without auth params byte-for-byte', () => {
    expect(scrubUrl('https://playstreakle.com/?utm_campaign=spring%20sale&ref=a/b&flag'))
      .toBe('https://playstreakle.com/?utm_campaign=spring%20sale&ref=a/b&flag')
  })
})

describe('scrubAnalyticsEvent', () => {
  it('scrubs the URL and keeps the rest of the event', () => {
    expect(scrubAnalyticsEvent({ type: 'pageview', url: 'https://playstreakle.com/#refresh_token=r1' }))
      .toEqual({ type: 'pageview', url: 'https://playstreakle.com/' })
  })

  it('drops an event whose URL cannot be parsed', () => {
    expect(scrubAnalyticsEvent({ type: 'pageview', url: 'not a url' })).toBeNull()
  })
})
