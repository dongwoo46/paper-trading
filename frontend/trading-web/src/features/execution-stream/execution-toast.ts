import { decodeExecutionEvent, type ExecutionEvent } from "@/shared/api/execution-event"
import { DecodeError } from "@/shared/api/decode"
import { formatDecimal, formatWon } from "@/shared/lib/decimal"

export type ToastTone = "buy" | "sell" | "error"

export type Toast = {
  id: number
  tone: ToastTone
  title: string
  detail: string | null
  note: string | null
}

export type ToastContent = Omit<Toast, "id">

// v3 §2-7: 기존 동작 유지
export const MAX_TOASTS = 5
export const TOAST_LIFETIME_MS = 4500

const UNREADABLE_TITLE = "체결 알림을 해석하지 못했습니다"

// 기존 표기: KRW 는 «원», 그 밖은 «$»
const formatPrice = (event: ExecutionEvent): string =>
  event.currency === "KRW"
    ? `${formatWon(event.price)}원`
    : `$${formatDecimal(event.price)}`

function contentFromEvent(event: ExecutionEvent): ToastContent {
  const isBuy = event.side === "BUY"
  return {
    tone: isBuy ? "buy" : "sell",
    title: isBuy ? "매수 체결" : "매도 체결",
    detail: `${event.tickerName ?? event.ticker} ${formatDecimal(event.quantity)} @ ${formatPrice(event)}`,
    note: `주문 번호 ${event.orderId}`,
  }
}

/** SSE data → 토스트 내용, 파싱·디코드 실패만 안내 토스트로 바꾸고 그 밖의 예외는 다시 던짐 */
export function toastContentFromData(data: string): ToastContent {
  try {
    return contentFromEvent(decodeExecutionEvent(data))
  } catch (error) {
    if (!(error instanceof SyntaxError) && !(error instanceof DecodeError)) throw error
    return { tone: "error", title: UNREADABLE_TITLE, detail: null, note: null }
  }
}

/** 새 토스트를 끝에 붙이고 최대 개수를 넘으면 가장 오래된 것부터 뺌 */
export function appendToast(list: readonly Toast[], toast: Toast): Toast[] {
  return [...list, toast].slice(-MAX_TOASTS)
}
