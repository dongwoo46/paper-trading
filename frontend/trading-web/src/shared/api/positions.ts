import type { DecimalString } from "@/shared/lib/decimal"
import type { RateFraction } from "@/shared/lib/rate"

import {
  decodeArray,
  decodeDecimal,
  decodeNullable,
  decodeObject,
  decodeOneOf,
  decodeRateFraction,
  decodeString,
} from "./decode"
import { requestJson } from "./http"
import { decodeMarketType, type MarketType } from "./market-type"

/** 백엔드 PriceSource.kt */
export const PRICE_SOURCES = ["REDIS_LIVE", "REDIS_STALE", "MANUAL", "UNKNOWN"] as const

export type PriceSource = (typeof PRICE_SOURCES)[number]

/** PositionResponse.kt, 현재가 이하 4개는 시세 없으면 null(EDGE-06), 수익률은 소수 비율 */
export type Position = {
  ticker: string
  marketType: MarketType
  quantity: DecimalString
  orderableQuantity: DecimalString
  lockedQuantity: DecimalString
  avgBuyPrice: DecimalString
  currentPrice: DecimalString | null
  evaluationAmount: DecimalString | null
  unrealizedPnl: DecimalString | null
  returnRate: RateFraction | null
  priceSource: PriceSource
  priceUpdatedAt: string | null
}

const decodePositions = decodeArray(
  decodeObject<Position>({
    ticker: decodeString,
    marketType: decodeMarketType,
    quantity: decodeDecimal,
    orderableQuantity: decodeDecimal,
    lockedQuantity: decodeDecimal,
    avgBuyPrice: decodeDecimal,
    currentPrice: decodeNullable(decodeDecimal),
    evaluationAmount: decodeNullable(decodeDecimal),
    unrealizedPnl: decodeNullable(decodeDecimal),
    returnRate: decodeNullable(decodeRateFraction),
    priceSource: decodeOneOf(PRICE_SOURCES),
    priceUpdatedAt: decodeNullable(decodeString),
  })
)

/** GET /api/v1/accounts/{id}/positions */
export function fetchPositions(accountId: number, signal?: AbortSignal): Promise<Position[]> {
  return requestJson(`/api/v1/accounts/${accountId}/positions`, decodePositions, { signal })
}
