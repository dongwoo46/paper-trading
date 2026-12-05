import type { StrategyKind } from '../shared/data'

export const KIND_LABEL: Record<StrategyKind, string> = {
  PRICE_BREAKOUT_BUY: '가격 돌파 매수', STOP_LOSS: '손절', TAKE_PROFIT: '익절', LOSS_RATE_SELL: '손실률 매도', MA_CROSS: '이동평균 교차',
}
