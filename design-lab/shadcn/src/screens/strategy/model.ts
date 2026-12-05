import { ENGINE_LABEL } from '@/shared/format'
import { STRATEGIES, type ApprovalStatus, type EngineState, type Strategy, type StrategyKind } from '@/shared/data'

export const KIND_LABEL: Record<StrategyKind, string> = {
  PRICE_BREAKOUT_BUY: '가격 돌파 매수',
  STOP_LOSS: '손절',
  TAKE_PROFIT: '익절',
  LOSS_RATE_SELL: '손실률 매도',
  MA_CROSS: '이동평균 교차',
}

export interface StrategyOverride {
  approval?: ApprovalStatus
  engine?: EngineState
  approvedAt?: string
  approvedBy?: string
}

/** 화면 안에서 승인·비활성·엔진 조작을 반영한 전략 목록(원본 데이터는 불변) */
export function applyOverrides(overrides: Record<string, StrategyOverride>): Strategy[] {
  return STRATEGIES.map((s) => {
    const o = overrides[s.id]
    if (!o) return s
    const approval = o.approval ?? s.approval
    const engine = o.engine ?? s.engine
    return { ...s, approval, engine, approvedAt: o.approvedAt ?? s.approvedAt, approvedBy: o.approvedBy ?? s.approvedBy, orderAllowed: approval === 'OPERATING' && engine === 'RUNNING' }
  })
}

export function notOrderableReason(s: Strategy): string | null {
  if (s.approval === 'INACTIVE') return '비활성화된 전략입니다. 주문이 생성되지 않습니다'
  if (s.approval !== 'OPERATING') return '승인 전 전략입니다. 승인되기 전에는 주문이 생성되지 않습니다'
  if (s.engine !== 'RUNNING') return `엔진이 ${ENGINE_LABEL[s.engine]} 상태입니다`
  return null
}

export const familySorted = (list: Strategy[]) => [...list].sort((a, b) => (a.family === b.family ? a.version - b.version : a.family < b.family ? -1 : 1))
