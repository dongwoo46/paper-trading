import { createContext, useContext } from 'react'
import { ACCOUNTS, NOTIFICATIONS, STRATEGIES, type Account, type Strategy } from '../shared/data'

export type ScreenKey = 'home' | 'account' | 'portfolio' | 'order' | 'history' | 'strategy' | 'compare' | 'research' | 'events' | 'chart' | 'backtest' | 'collector'
export type DemoState = 'normal' | 'loading' | 'empty' | 'error'
export interface NavParams {
  code?: string
  /** 전략 관리로 이동할 때 적용할 엔진 상태 필터 */
  engine?: string
  strategyId?: string
  source?: string
}

export interface AppCtx {
  accountId: string
  account: Account
  setAccountId: (id: string) => void
  mode: 'light' | 'dark'
  setMode: (m: 'light' | 'dark') => void
  screen: ScreenKey
  params: NavParams
  nav: (screen: ScreenKey, params?: NavParams) => void
  demo: DemoState
  setDemo: (d: DemoState) => void
  refreshing: boolean
  refresh: () => void
  /** 수동 갱신 횟수(갱신 시 차트·표가 다시 그려지도록 키로 사용) */
  refreshTick: number
  strategies: Strategy[]
  patchStrategy: (id: string, patch: Partial<Strategy>) => void
  notifications: typeof NOTIFICATIONS
  openNotifications: () => void
  setNotifications: (n: typeof NOTIFICATIONS) => void
}

export const AppContext = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const v = useContext(AppContext)
  if (!v) throw new Error('AppContext missing')
  return v
}

export const INITIAL_STRATEGIES = STRATEGIES
export const ACCOUNT_LIST = ACCOUNTS
