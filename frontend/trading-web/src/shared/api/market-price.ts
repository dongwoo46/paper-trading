import type { DecimalString } from "@/shared/lib/decimal"

import {
  DecodeError,
  decodeArray,
  decodeDecimal,
  decodeObject,
  decodeString,
  type Decoder,
} from "./decode"
import { ApiError } from "./error"
import { requestJson } from "./http"

export type CurrentPrice = { price: DecimalString; asOf: string }

type FeatureClose = { close: DecimalString }
type MarketFeature = { asOf: string; features: FeatureClose[] }

const decodeMarketFeature = decodeObject<MarketFeature>({
  asOf: decodeString,
  features: decodeArray(decodeObject<FeatureClose>({ close: decodeDecimal })),
})

const decodeCurrentPrice: Decoder<CurrentPrice> = (value, path) => {
  const feature = decodeMarketFeature(value, path)
  const [first] = feature.features
  if (first === undefined) throw new DecodeError(`${path}.features`, "1개 이상의 구간", [])
  return { price: first.close, asOf: feature.asOf }
}

/** GET /api/market/features/{symbol}?windows=1m, 1분 구간 종가 = 현재가, 시세 없음(404)은 오류가 아니라 null */
export async function fetchCurrentPrice(
  symbol: string,
  signal?: AbortSignal
): Promise<CurrentPrice | null> {
  try {
    return await requestJson(
      `/api/market/features/${encodeURIComponent(symbol)}?windows=1m`,
      decodeCurrentPrice,
      { signal }
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}
