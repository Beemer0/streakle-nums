import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { fetchAllRows } from './pagedFetch'
import { useAuth } from './AuthContext'
import { streakStatus, RESULT_SAVED } from './streak'

// The player's results for one game that decide their streak: every won day,
// and today's row (a loss today ends the streak; no row yet leaves it at risk).
// Both reads go out at once.
async function readStreak(userId, game) {
  const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local time
  const mine = (columns) => supabase.from('game_results').select(columns).eq('user_id', userId).eq('game', game)
  try {
    const [won, todays] = await Promise.all([
      fetchAllRows(() => mine('puzzle_date').eq('completed', true), ['puzzle_date']),
      mine('puzzle_date, completed').eq('puzzle_date', today),
    ])
    const error = won.error ?? todays.error
    if (error) throw error
    const results = [...won.data.map(r => ({ puzzle_date: r.puzzle_date, completed: true })), ...todays.data]
    return { ...streakStatus(results, today), error: null }
  } catch (error) {
    console.error('Error loading streak:', error)
    return { error }
  }
}

/**
 * The signed-in player's streak for one game, live: it waits while the
 * session is read, is 0 for a guest (and the moment a player signs out),
 * re-reads when the player changes and whenever a result of theirs for this
 * game reaches the database (saveResult's RESULT_SAVED).
 *
 * @param {string} game - a GAMES key
 * @returns {{ streak: number, atRisk: boolean, loading: boolean, error: unknown }}
 *   atRisk: the streak ends unless today is played; error: the last read failed
 *   (the streak then stays at what it was, or 0)
 */
export function useStreak(game) {
  const { user, loading: authLoading } = useAuth()
  const userId = authLoading ? null : user?.id ?? null
  // The last read's answer, and whose: it only shows for that player and game.
  const [shown, setShown] = useState(null)

  useEffect(() => {
    if (!userId) return
    let live = true
    let latest = 0
    const load = async () => {
      const ticket = ++latest
      const read = await readStreak(userId, game)
      // Dropped if a newer read went out, or this player or game is gone.
      if (!live || ticket !== latest) return
      setShown(prev => {
        if (!read.error) return { userId, game, ...read }
        const kept = prev?.userId === userId && prev.game === game ? prev : { streak: 0, atRisk: false }
        return { ...kept, userId, game, error: read.error }
      })
    }
    const onSaved = ({ detail }) => {
      if (detail?.userId === userId && detail.game === game) load()
    }
    load()
    window.addEventListener(RESULT_SAVED, onSaved)
    return () => {
      live = false
      window.removeEventListener(RESULT_SAVED, onSaved)
    }
  }, [userId, game])

  const current = userId && shown?.userId === userId && shown.game === game ? shown : null
  return {
    streak: current?.streak ?? 0,
    atRisk: current?.atRisk ?? false,
    loading: !!authLoading || (!!userId && !current),
    error: current?.error ?? null,
  }
}
