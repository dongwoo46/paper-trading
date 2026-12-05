import { createContext, useContext } from 'react'
import type { AiCandidate, EngineState, Strategy } from './shared/data'

export type PageKey = 'home' | 'account' | 'portfolio' | 'order' | 'history' | 'strategy' | 'compare' | 'research' | 'events' | 'chart' | 'backtest' | 'collector'
export type DemoState = 'ready' | 'loading' | 'empty' | 'error'

export interface NavExtra { engine?: EngineState }

export interface AppCtx {
  page: PageKey
  /** 화면 이동. code 는 주문창·차트의 사전 선택 종목, extra 는 이동 대상 화면의 초기 필터 */
  go: (page: PageKey, code?: string, extra?: NavExtra) => void
  navExtra: NavExtra | null
  code: string
  setCode: (code: string) => void
  accountId: string
  setAccountId: (id: string) => void
  demo: DemoState
  setDemo: (d: DemoState) => void
  refreshing: boolean
  refresh: () => void
  /** 읽음 처리된 알림 id */
  readIds: string[]
  markAllRead: () => void
  notifOpen: boolean
  setNotifOpen: (v: boolean) => void
  /** 전략·후보는 승인/비활성 동작을 화면 사이에서 공유하기 위해 전역으로 둔다 */
  strategies: Strategy[]
  updateStrategy: (id: string, patch: Partial<Strategy>) => void
  candidates: AiCandidate[]
  updateCandidate: (id: string, patch: Partial<AiCandidate>) => void
}

export const AppContext = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const v = useContext(AppContext)
  if (!v) throw new Error('AppProvider 밖에서 사용')
  return v
}
