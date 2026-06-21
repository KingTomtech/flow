import { createContext, useContext, useState, useCallback } from 'react'

const STORAGE_KEY = 'moviebox_watchlist'

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
}

const WatchlistCtx = createContext(null)

export function WatchlistProvider({ children }) {
  const [list, setList] = useState(load)

  const toggle = useCallback((item) => {
    setList(prev => {
      const id   = String(item.subjectId || item.id || '')
      const exists = prev.some(x => String(x.subjectId || x.id) === id)
      const next   = exists
        ? prev.filter(x => String(x.subjectId || x.id) !== id)
        : [...prev, item]
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const isInWatchlist = useCallback((id) => {
    return list.some(x => String(x.subjectId || x.id) === String(id))
  }, [list])

  const clear = useCallback(() => {
    setList([])
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
  }, [])

  return (
    <WatchlistCtx.Provider value={{ list, toggle, isInWatchlist, clear }}>
      {children}
    </WatchlistCtx.Provider>
  )
}

export function useWatchlist() {
  const ctx = useContext(WatchlistCtx)
  if (!ctx) throw new Error('useWatchlist must be used inside WatchlistProvider')
  return ctx
}
