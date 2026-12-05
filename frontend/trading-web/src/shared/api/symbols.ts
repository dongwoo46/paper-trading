import { decodeArray, decodeObject, decodeString } from "./decode"
import { requestJson } from "./http"
import type { MarketType } from "./market-type"

/** 종목 목록 한 번에 받는 건수(서버 목록 앞부분), 국내 목록 API 의 상한 200 에 맞춤 */
export const SYMBOL_LIST_LIMIT = 200

/** 목록의 한 종목. marketType 이 null 이면 주문 시장을 알 수 없어 주문 대상으로 고를 수 없음 */
export type SymbolEntry = {
  ticker: string
  name: string
  /** 목록 응답의 시장 값 그대로(표시용) */
  marketLabel: string
  marketType: MarketType | null
}

/** 주문 대상으로 고른 종목(주문 시장은 목록 행에서 정해짐, 직접 입력 없음) */
export type SymbolChoice = { ticker: string; name: string; marketType: MarketType }

// 국내 목록(KrSymbolResponse.market)은 주문 시장 이름과 같은 값만 옮김
const orderMarketOfKr = (market: string): MarketType | null =>
  market === "KOSPI" || market === "KOSDAQ" ? market : null

// 해외 카탈로그(YfinanceSymbolResponse.market)는 US·INDEX 만 있고 NASDAQ·NYSE 를 가리지 못함. 시장 값에 따라 수수료 정책이 달라 추측하지 않고 비워 둠(사람 결정 대기)
const ORDER_MARKET_OF_CATALOG: Readonly<Record<string, MarketType>> = {}
const orderMarketOfCatalog = (market: string): MarketType | null =>
  Object.hasOwn(ORDER_MARKET_OF_CATALOG, market) ? ORDER_MARKET_OF_CATALOG[market] : null

type KrRow = { symbol: string; name: string; market: string }
type CatalogRow = { ticker: string; name: string; market: string }

const decodeKrRows = decodeArray(
  decodeObject<KrRow>({ symbol: decodeString, name: decodeString, market: decodeString })
)
const decodeCatalogSearch = decodeObject<{ items: CatalogRow[] }>({
  items: decodeArray(decodeObject<CatalogRow>({ ticker: decodeString, name: decodeString, market: decodeString })),
})

const listQuery = (query: string, extra: Record<string, string> = {}) =>
  new URLSearchParams({ query: query.trim(), ...extra, limit: String(SYMBOL_LIST_LIMIT) }).toString()

/** GET /api/symbols/kr?query&limit, 국내 종목(KOSPI·KOSDAQ) */
export async function fetchKrSymbols(query: string, signal?: AbortSignal): Promise<SymbolEntry[]> {
  const rows = await requestJson(`/api/symbols/kr?${listQuery(query)}`, decodeKrRows, { signal })
  return rows.map((row) => ({
    ticker: row.symbol,
    name: row.name,
    marketLabel: row.market,
    marketType: orderMarketOfKr(row.market),
  }))
}

/** GET /api/yfinance/symbols/search?query&status=all&limit, 카탈로그에 등록된 해외 종목 */
export async function fetchOverseasSymbols(query: string, signal?: AbortSignal): Promise<SymbolEntry[]> {
  const body = await requestJson(
    `/api/yfinance/symbols/search?${listQuery(query, { status: "all" })}`,
    decodeCatalogSearch,
    { signal }
  )
  return body.items.map((row) => ({
    ticker: row.ticker,
    name: row.name,
    marketLabel: row.market,
    marketType: orderMarketOfCatalog(row.market),
  }))
}
