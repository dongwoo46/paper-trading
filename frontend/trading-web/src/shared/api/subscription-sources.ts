import {
  decodeArray,
  decodeBoolean,
  decodeObject,
  decodeOneOf,
  decodeRecord,
  decodeSafeInteger,
  decodeString,
  type Decoder,
} from "./decode"
import { requestJson } from "./http"

export const SUBSCRIPTION_SOURCES = ["kis", "upbit", "pykrx", "yfinance", "fred"] as const
export type SubscriptionSourceId = (typeof SUBSCRIPTION_SOURCES)[number]

export const SOURCE_LABEL: Record<SubscriptionSourceId, string> = {
  kis: "KIS 실시간",
  upbit: "Upbit",
  pykrx: "일봉 pykrx",
  yfinance: "일봉 yfinance",
  fred: "거시 FRED",
}

/** 소스 하나를 가리킴, mode 는 KIS 만 쓰고(paper·live) 나머지는 빈 문자열 */
export type SourceScope = { source: SubscriptionSourceId; mode: string }

/** 소스마다 다른 응답 항목을 한 모양으로, subscribed 는 서버가 항목에 알려 주지 않으면(KIS 카탈로그) null */
export type SourceRow = {
  code: string
  name: string | null
  market: string | null
  subscribed: boolean | null
}

export type CatalogPage = {
  items: SourceRow[]
  returnedCount: number
  totalCatalogCount: number
  totalSubscribedCount: number
}

export type SubscriptionAction = "subscribe" | "unsubscribe"

export type SyncCount = { label: string; count: number }

/** 카탈로그 한 번에 가져오는 최대(서버 상한 500), 화면은 그 안에서 20건씩 보임 */
export const CATALOG_LIMIT = 500

/** 카탈로그 검색 조건: 이름·코드 검색어와 시장(빈 문자열 = 전체), 둘 다 서버가 500건으로 자르기 전에 거름 */
export type CatalogSearch = { query: string; market: string }

type Spec = {
  catalogUrl: (search: CatalogSearch, mode: string) => string
  decodeRow: Decoder<SourceRow>
  listUrl: string
  decodeList: (mode: string) => Decoder<SourceRow[]>
  changeBody: (code: string, mode: string) => unknown
  sync?: { url: string; counts: { key: string; label: string }[] }
}

const mapped =
  <Raw, Out>(decode: Decoder<Raw>, convert: (raw: Raw) => Out): Decoder<Out> =>
  (value, path) =>
    convert(decode(value, path))

const decodeKisRow = mapped(
  decodeObject({ symbol: decodeString, name: decodeString, market: decodeString }),
  (raw): SourceRow => ({ code: raw.symbol, name: raw.name, market: raw.market, subscribed: null })
)

const decodeUpbitRow = mapped(
  decodeObject({ market: decodeString, name: decodeString, marketGroup: decodeString, enabled: decodeBoolean }),
  (raw): SourceRow => ({ code: raw.market, name: raw.name, market: raw.marketGroup, subscribed: raw.enabled })
)

const decodePykrxRow = mapped(
  decodeObject({ symbol: decodeString, name: decodeString, market: decodeString, enabled: decodeBoolean }),
  (raw): SourceRow => ({ code: raw.symbol, name: raw.name, market: raw.market, subscribed: raw.enabled })
)

const decodeYfinanceRow = mapped(
  decodeObject({ ticker: decodeString, name: decodeString, market: decodeString, enabled: decodeBoolean }),
  (raw): SourceRow => ({ code: raw.ticker, name: raw.name, market: raw.market, subscribed: raw.enabled })
)

const decodeFredRow = mapped(
  decodeObject({ seriesId: decodeString, title: decodeString, category: decodeString, enabled: decodeBoolean }),
  (raw): SourceRow => ({ code: raw.seriesId, name: raw.title, market: raw.category, subscribed: raw.enabled })
)

// KisSubscriptionController.list: 모드 → 종목 코드 목록, 그 모드가 없으면 구독 없음
const kisList =
  (mode: string): Decoder<SourceRow[]> =>
  (value, path) => {
    const record = decodeRecord(value, path)
    const codes = Object.hasOwn(record, mode) ? decodeArray(decodeString)(record[mode], `${path}.${mode}`) : []
    return codes.map((code) => ({ code, name: null, market: null, subscribed: true }))
  }

/** 카탈로그 요청 쿼리: 시장 파라미터 이름은 소스마다 다르고(KIS·pykrx·yfinance market, Upbit marketGroup, FRED category), 비면 보내지 않음 */
const catalogQuery = ({ query, market }: CatalogSearch, marketParam: string, extra = ""): string => {
  const marketPart = market === "" ? "" : `&${marketParam}=${encodeURIComponent(market)}`
  return `query=${encodeURIComponent(query)}${extra}${marketPart}&limit=${CATALOG_LIMIT}`
}

/** 소스별 경로·요청 키·응답 모양을 한 표에 모음, selections 와 같은 처리의 별칭은 쓰지 않고 subscriptions 경로만 씀 */
const SPECS: Record<SubscriptionSourceId, Spec> = {
  // 변경은 ws/subscriptions(실제 KIS WebSocket 구독 메시지까지 보냄), symbols/subscriptions 는 등록 상태만 바꾸고 보내지 않음
  kis: {
    catalogUrl: (search, mode) =>
      `/api/kis/symbols/catalog?${catalogQuery(search, "market", `&mode=${encodeURIComponent(mode)}&channel=ws`)}`,
    decodeRow: decodeKisRow,
    listUrl: "/api/kis/ws/subscriptions",
    decodeList: kisList,
    changeBody: (code, mode) => ({ mode, symbol: code }),
  },
  upbit: {
    catalogUrl: (search) => `/api/upbit/markets/catalog?${catalogQuery(search, "marketGroup")}`,
    decodeRow: decodeUpbitRow,
    listUrl: "/api/upbit/markets/subscriptions",
    decodeList: () => decodeArray(decodeUpbitRow),
    changeBody: (code) => ({ market: code }),
    sync: { url: "/api/upbit/markets/catalog/sync", counts: [{ key: "processed", label: "처리" }] },
  },
  pykrx: {
    catalogUrl: (search) => `/api/pykrx/symbols/catalog?${catalogQuery(search, "market")}`,
    decodeRow: decodePykrxRow,
    listUrl: "/api/pykrx/symbols/subscriptions",
    decodeList: () => decodeArray(decodePykrxRow),
    changeBody: (code) => ({ symbol: code }),
    sync: { url: "/api/pykrx/symbols/catalog/sync", counts: [{ key: "affectedRows", label: "반영" }] },
  },
  yfinance: {
    catalogUrl: (search) => `/api/yfinance/symbols/catalog?${catalogQuery(search, "market")}`,
    decodeRow: decodeYfinanceRow,
    listUrl: "/api/yfinance/symbols/subscriptions",
    decodeList: () => decodeArray(decodeYfinanceRow),
    changeBody: (code) => ({ ticker: code }),
  },
  fred: {
    catalogUrl: (search) => `/api/fred/series/catalog?${catalogQuery(search, "category")}`,
    decodeRow: decodeFredRow,
    listUrl: "/api/fred/series/subscriptions",
    decodeList: () => decodeArray(decodeFredRow),
    changeBody: (code) => ({ seriesId: code }),
    sync: {
      url: "/api/fred/series/catalog/sync",
      counts: [
        { key: "processedCategories", label: "카테고리" },
        { key: "upsertedSeries", label: "시리즈" },
      ],
    },
  },
}

/** 쿼리 키·무효화에 쓰는 이름, KIS 만 모드가 들어감 */
export const scopeKey = ({ source, mode }: SourceScope): string =>
  source === "kis" ? `kis:${mode}` : source

export const canSyncCatalog = (source: SubscriptionSourceId): boolean => SPECS[source].sync !== undefined

// 응답이 타입 없는 Map 이라 필드를 하나씩 검사(RISK-10), 모양이 다르면 영역 에러
const decodeCatalogPage = (decodeRow: Decoder<SourceRow>) =>
  decodeObject<CatalogPage>({
    items: decodeArray(decodeRow),
    returnedCount: decodeSafeInteger,
    totalCatalogCount: decodeSafeInteger,
    totalSubscribedCount: decodeSafeInteger,
  })

/** 소스별 카탈로그 검색(query 는 서버가 이름·코드로 거름) */
export function fetchCatalog(scope: SourceScope, search: CatalogSearch, signal?: AbortSignal): Promise<CatalogPage> {
  const spec = SPECS[scope.source]
  return requestJson(spec.catalogUrl(search, scope.mode), decodeCatalogPage(spec.decodeRow), { signal })
}

/** 소스별 구독 중 목록 */
export function fetchSubscribed(scope: SourceScope, signal?: AbortSignal): Promise<SourceRow[]> {
  const spec = SPECS[scope.source]
  return requestJson(spec.listUrl, spec.decodeList(scope.mode), { signal })
}

const decodeChangeStatus = decodeObject<{ status: string }>({ status: decodeString })

/** 구독(POST)·해지(DELETE), 서버는 거절도 200 과 status 문자열로 주므로 판정은 부르는 쪽이 함. 같은 요청을 다시 보내도 already_* 로 끝남 */
export async function changeSubscription(
  scope: SourceScope,
  action: SubscriptionAction,
  code: string
): Promise<string> {
  const spec = SPECS[scope.source]
  const result = await requestJson(spec.listUrl, decodeChangeStatus, {
    method: action === "subscribe" ? "POST" : "DELETE",
    body: spec.changeBody(code, scope.mode),
  })
  return result.status
}

const decodeSyncResult =
  (counts: { key: string; label: string }[]): Decoder<SyncCount[]> =>
  (value, path) => {
    const record = decodeRecord(value, path)
    decodeOneOf(["synced"] as const)(record.status, `${path}.status`)
    return counts.map(({ key, label }) => ({ label, count: decodeSafeInteger(record[key], `${path}.${key}`) }))
  }

/** 카탈로그 동기화(Upbit·pykrx·FRED), 서버가 외부 목록으로 카탈로그를 upsert 하므로 다시 보내도 누적되지 않음 */
export function syncCatalog(source: SubscriptionSourceId): Promise<SyncCount[]> {
  const sync = SPECS[source].sync
  if (sync === undefined) throw new Error(`${source} 는 카탈로그 동기화가 없습니다`)
  return requestJson(sync.url, decodeSyncResult(sync.counts), { method: "POST" })
}
