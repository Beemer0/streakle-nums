// Vercel Analytics records the full page URL. Drop the fragment and the OAuth
// callback's query params so nothing from sign-in ever reaches the beacon.
const AUTH_PARAMS = ['code', 'error', 'error_code', 'error_description']
// A link sent from the Supabase dashboard comes back with the session itself,
// or its error, after the # instead.
const AUTH_FRAGMENT_PARAMS = ['access_token', 'refresh_token', ...AUTH_PARAMS]

/**
 * Whether an address still holds what sign-in came back with, in its query or
 * after the #.
 *
 * @param {URL} url
 */
export const hasAuthParams = (url) => {
  const fragment = new URLSearchParams(url.hash.slice(1))
  return AUTH_PARAMS.some(p => url.searchParams.has(p)) || AUTH_FRAGMENT_PARAMS.some(p => fragment.has(p))
}

export function scrubUrl(url) {
  const u = new URL(url)
  u.hash = ''
  // Touch the query only when it holds one: deleting re-encodes the rest.
  if (hasAuthParams(u)) AUTH_PARAMS.forEach(p => u.searchParams.delete(p))
  return u.href
}

// Analytics' beforeSend hook. An unparseable URL drops the event rather than
// risk sending it unscrubbed.
export function scrubAnalyticsEvent(event) {
  try {
    return { ...event, url: scrubUrl(event.url) }
  } catch {
    return null
  }
}
