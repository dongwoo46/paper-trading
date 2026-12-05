import { decodeExecutionEvent, type ExecutionEvent } from "@/shared/api/execution-event"
import { DecodeError } from "@/shared/api/decode"
import { formatDecimal, formatWon } from "@/shared/lib/decimal"

/** neutral 은 체결이 아닌 알림(구독 변경 결과 등)의 성공 톤, 매수·매도 색을 빌리지 않음 */
export type ToastTone = "buy" | "sell" | "error" | "neutral"

/** 알림 종류: 체결 스트림이 만든 것(execution)과 화면이 올린 것(notice, 구독·동기화·수집 결과 등), 종류마다 자기 칸을 따로 셈 */
export type ToastKind = "execution" | "notice"

export type Toast = {
  id: number
  kind: ToastKind
  tone: ToastTone
  title: string
  detail: string | null
  note: string | null
}

/** 화면이 올리는 알림 내용, 종류는 스택이 notice 로 찍음 */
export type ToastContent = Omit<Toast, "id" | "kind">

export type KindedToastContent = ToastContent & { kind: ToastKind }

// v3 §2-7: 기존 동작 유지
export const MAX_TOASTS = 5
export const TOAST_LIFETIME_MS = 4500

const UNREADABLE_TITLE = "체결 알림을 해석하지 못했습니다"

// 기존 표기: KRW 는 «원», 그 밖은 «$»
const formatPrice = (event: ExecutionEvent): string =>
  event.currency === "KRW"
    ? `${formatWon(event.price)}원`
    : `$${formatDecimal(event.price)}`

function contentFromEvent(event: ExecutionEvent): KindedToastContent {
  const isBuy = event.side === "BUY"
  return {
    kind: "execution",
    tone: isBuy ? "buy" : "sell",
    title: isBuy ? "매수 체결" : "매도 체결",
    detail: `${event.tickerName ?? event.ticker} ${formatDecimal(event.quantity)} @ ${formatPrice(event)}`,
    note: `주문 번호 ${event.orderId}`,
  }
}

/** SSE data → 토스트 내용, 파싱·디코드 실패만 안내 토스트로 바꾸고 그 밖의 예외는 다시 던짐 */
export function toastContentFromData(data: string): KindedToastContent {
  try {
    return contentFromEvent(decodeExecutionEvent(data))
  } catch (error) {
    if (!(error instanceof SyntaxError) && !(error instanceof DecodeError)) throw error
    return { kind: "execution", tone: "error", title: UNREADABLE_TITLE, detail: null, note: null }
  }
}

/** 새 토스트를 끝에 붙이고, 같은 종류가 최대 개수를 넘으면 그 종류에서 가장 오래된 것부터 뺌(다른 종류는 밀어내지 않음, 쌓인 순서 유지) */
export function appendToast(list: readonly Toast[], toast: Toast): Toast[] {
  const sameKind = list.filter((item) => item.kind === toast.kind)
  const overflow = sameKind.length + 1 - MAX_TOASTS
  const evicted = new Set(sameKind.slice(0, overflow > 0 ? overflow : 0).map((item) => item.id))
  return [...list.filter((item) => !evicted.has(item.id)), toast]
}
