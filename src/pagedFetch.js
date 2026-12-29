// PostgREST answers at most 1,000 rows a request and says nothing about the
// rest, so a read that can outgrow that must ask for them a page at a time.
export const PAGE_SIZE = 1000

/**
 * Every row of a query, however many there are. The pages are read in order,
 * so the order must be total (a unique key, or one within the filter), or a
 * row could move between pages and be missed. Put the column that grows
 * first: rows added meanwhile then land on the last page.
 *
 * @param {() => object} makeQuery - a new, unordered supabase-js query each call
 * @param {string[]} orderBy - the columns that make the order total
 * @returns {Promise<{ data: object[] | null, error: unknown }>} the shape one
 *   supabase-js read has; a page that fails fails the whole read
 */
export async function fetchAllRows(makeQuery, orderBy) {
  if (!orderBy?.length) throw new Error('fetchAllRows needs the columns to order by')
  const readPage = (from) =>
    orderBy.reduce((q, column) => q.order(column), makeQuery()).range(from, from + PAGE_SIZE - 1)

  let rows = []
  for (;;) {
    const { data, error } = await readPage(rows.length)
    if (error) return { data: null, error }
    rows = rows.concat(data)
    if (data.length < PAGE_SIZE) return { data: rows, error: null }
  }
}
