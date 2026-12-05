import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { AppContext, type DemoState, type NavExtra, type PageKey } from './appContext'
import { ACCOUNTS, AI_CANDIDATES, NOTIFICATIONS, STRATEGIES, type AiCandidate, type Strategy } from './shared/data'

const REFRESH_MS = 900

export function AppProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageKey>('home')
  const [navExtra, setNavExtra] = useState<NavExtra | null>(null)
  const [code, setCode] = useState('005930')
  const [accountId, setAccountId] = useState(ACCOUNTS[0].id)
  const [demo, setDemo] = useState<DemoState>('ready')
  const [refreshing, setRefreshing] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [readIds, setReadIds] = useState<string[]>(() => NOTIFICATIONS.filter((n) => n.read).map((n) => n.id))
  const [strategies, setStrategies] = useState<Strategy[]>(STRATEGIES)
  const [candidates, setCandidates] = useState<AiCandidate[]>(AI_CANDIDATES)

  const go = useCallback((p: PageKey, c?: string, extra?: NavExtra) => {
    if (c) setCode(c)
    setNavExtra(extra ?? null)
    setPage(p)
  }, [])
  const refresh = useCallback(() => {
    setRefreshing(true)
    window.setTimeout(() => setRefreshing(false), REFRESH_MS)
  }, [])
  const markAllRead = useCallback(() => setReadIds(NOTIFICATIONS.map((n) => n.id)), [])
  const updateStrategy = useCallback((id: string, patch: Partial<Strategy>) => {
    setStrategies((l) => l.map((s) => {
      if (s.id !== id) return s
      const n = { ...s, ...patch }
      return { ...n, orderAllowed: n.approval === 'OPERATING' && n.engine === 'RUNNING' }
    }))
  }, [])
  const updateCandidate = useCallback((id: string, patch: Partial<AiCandidate>) => setCandidates((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c))), [])

  const value = useMemo(
    () => ({
      page, go, navExtra, code, setCode, accountId, setAccountId, demo, setDemo: setDemo as (d: DemoState) => void, refreshing, refresh,
      readIds, markAllRead, notifOpen, setNotifOpen, strategies, updateStrategy, candidates, updateCandidate,
    }),
    [page, go, navExtra, code, accountId, demo, refreshing, refresh, readIds, markAllRead, notifOpen, strategies, updateStrategy, candidates, updateCandidate],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
