import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { ACCOUNTS } from '@/shared/data'

export type PageKey = 'home' | 'account' | 'portfolio' | 'order' | 'history' | 'strategy' | 'compare' | 'research' | 'events' | 'chart' | 'backtest' | 'collector'
export type RegionState = 'ready' | 'loading' | 'empty' | 'error'
export interface NavParams {
  code?: string
  /** 전략 관리 진입 시 엔진 상태 필터 */
  engine?: string
  strategyId?: string
  /** 수집 현황 진입 시 소스 필터 */
  source?: string
}

interface AppContextValue {
  page: PageKey
  params: NavParams
  nav: (page: PageKey, params?: NavParams) => void
  accountId: string
  setAccountId: (id: string) => void
  regionState: RegionState
  setRegionState: (s: RegionState) => void
  refreshing: boolean
  refreshKey: number
  refresh: () => void
  notifOpen: boolean
  setNotifOpen: (open: boolean) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageKey>('home')
  const [params, setParams] = useState<NavParams>({})
  const [accountId, setAccountId] = useState(ACCOUNTS[0].id)
  const [regionState, setRegionState] = useState<RegionState>('ready')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)

  const nav = useCallback((p: PageKey, next: NavParams = {}) => {
    setPage(p)
    setParams(next)
  }, [])

  const refresh = useCallback(() => {
    setRefreshing(true)
    window.setTimeout(() => {
      setRefreshing(false)
      setRefreshKey((k) => k + 1)
    }, 900)
  }, [])

  const value = useMemo(
    () => ({ page, params, nav, accountId, setAccountId, regionState, setRegionState, refreshing, refreshKey, refresh, notifOpen, setNotifOpen }),
    [page, params, nav, accountId, regionState, refreshing, refreshKey, refresh, notifOpen],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
