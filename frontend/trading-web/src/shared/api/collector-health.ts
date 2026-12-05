import type { DecimalString } from "@/shared/lib/decimal"

import {
  decodeArray,
  decodeDecimal,
  decodeNullable,
  decodeObject,
  decodeOneOf,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { requestJson } from "./http"

/** OrderbookIngestHealthResponse.kt, 실패율은 서버 Double 이라 숫자 토큰 원문(금액 아님) */
export type IngestHealth = {
  receivedCount: number
  parseFailCount: number
  parseFailRatePct: DecimalString
  lastReceivedAtMs: number | null
  lastReceivedAgeMs: number | null
}

const decodeIngestHealth = decodeObject<IngestHealth>({
  receivedCount: decodeSafeInteger,
  parseFailCount: decodeSafeInteger,
  parseFailRatePct: decodeDecimal,
  lastReceivedAtMs: decodeNullable(decodeSafeInteger),
  lastReceivedAgeMs: decodeNullable(decodeSafeInteger),
})

/** collector-api GET /api/internal/kis/orderbook/ingest-health, 내부 경로라 백엔드가 바꿀 수 있음(RISK-11) */
export function fetchIngestHealth(signal?: AbortSignal): Promise<IngestHealth> {
  return requestJson("/api/internal/kis/orderbook/ingest-health", decodeIngestHealth, { signal })
}

export type RoutingSymbols = { slotUsed: number; slotMax: number; symbols: string[] }

/** RoutingStatusResponse(SubscriptionRoutingService.kt) 중 화면이 보는 부분 */
export type RoutingStatus = {
  mode: string
  ws: RoutingSymbols
  rest: RoutingSymbols
  sources: { manual: string[]; favorites: string[]; strategyPriority: string[] }
}

const decodeSymbols = decodeArray(decodeString)

const decodeRoutingSymbols = decodeObject<RoutingSymbols>({
  slotUsed: decodeSafeInteger,
  slotMax: decodeSafeInteger,
  symbols: decodeSymbols,
})

// 서버는 모드 오류·내부 오류도 200 으로 주고 status 에만 적음, ok 가 아니면 값이 비어 있어 «연결 없음» 으로 오해하므로 거부
const decodeRoutingStatus = decodeObject<RoutingStatus & { status: "ok" }>({
  mode: decodeString,
  ws: decodeRoutingSymbols,
  rest: decodeRoutingSymbols,
  sources: decodeObject({
    manual: decodeSymbols,
    favorites: decodeSymbols,
    strategyPriority: decodeSymbols,
  }),
  status: decodeOneOf(["ok"] as const),
})

/** collector-api GET /api/subscriptions/routing-status?mode */
export function fetchRoutingStatus(mode: string, signal?: AbortSignal): Promise<RoutingStatus> {
  return requestJson(
    `/api/subscriptions/routing-status?mode=${encodeURIComponent(mode)}`,
    decodeRoutingStatus,
    { signal }
  )
}
