import { decodeOneOf } from "./decode"

/** 백엔드 MarketType.kt */
export const MARKET_TYPES = ["KOSPI", "KOSDAQ", "NASDAQ", "NYSE", "CRYPTO"] as const

export type MarketType = (typeof MARKET_TYPES)[number]

export const decodeMarketType = decodeOneOf(MARKET_TYPES)
