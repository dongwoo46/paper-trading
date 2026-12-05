import { createContext, useContext, useMemo } from 'react'
import { theme } from 'antd'
import type { Tone } from '../shared/format'
import type { AiCandidate, Strategy } from '../shared/data'

export type DemoState = 'normal' | 'loading' | 'empty' | 'error'
export interface AppCtx {
  accountId: string
  setAccountId: (id: string) => void
  demo: DemoState
  setDemo: (d: DemoState) => void
  /** arg: 주문창·차트는 종목 코드, 전략 관리는 엔진 상태 필터 */
  nav: (key: string, arg?: string) => void
  openNoti: () => void
  strategies: Strategy[]
  candidates: AiCandidate[]
  /** 사람만 누르는 승인(승인대기 → 운영중). 승인자·시각을 남긴다 */
  approveStrategy: (id: string, by: string, comment?: string) => void
  deactivateStrategy: (id: string) => void
  toggleEngine: (id: string) => void
  decideCandidate: (id: string, state: 'APPROVED' | 'REJECTED', comment: string) => void
}
export const Ctx = createContext<AppCtx>(null as unknown as AppCtx)
export const useApp = () => useContext(Ctx)

/** 한국식 색: 상승=colorError(빨강), 하락=colorPrimary(파랑), 보합=colorTextTertiary */
export function useTones() {
  const { token } = theme.useToken()
  return useMemo(() => {
    const color: Record<Tone, string> = { up: token.colorError, down: token.colorPrimary, flat: token.colorTextTertiary }
    return { color, token }
  }, [token])
}
