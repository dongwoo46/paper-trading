import type { OrderSide, OrderStatus, OrderType } from "@/shared/api/orders"

// 주문 화면 공통 표기(주문 폼 확인 요약·미체결 표)
export const SIDE_LABEL: Record<OrderSide, string> = { BUY: "매수", SELL: "매도" }

export const ORDER_TYPE_LABEL: Record<OrderType, string> = { MARKET: "시장가", LIMIT: "지정가" }

/** v3 §7-4 상태 흐름의 첫 두 단계: 접수 → 부분 체결 */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "접수",
  PARTIAL: "부분 체결",
  FILLED: "체결 완료",
  CANCELLED: "취소",
  REJECTED: "거부",
}

// RULE-05: 매수·매도 tone 은 손익 tone 과 별개 토큰
export const SIDE_TONE_CLASS: Record<OrderSide, string> = {
  BUY: "text-tone-buy",
  SELL: "text-tone-sell",
}
