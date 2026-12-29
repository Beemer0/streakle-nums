/**
 * Runs a Supabase request; one that throws answers like one that failed, so a
 * caller has a single error to check.
 *
 * @param {() => PromiseLike<{ data: unknown, error: unknown }>} send
 * @returns {Promise<{ data: any, error: any }>}
 */
export async function attempt(send) {
  try {
    return await send()
  } catch (error) {
    return { data: null, error }
  }
}
