import { afterEach, describe, expect, it, vi } from "vitest"

import {
  fredSeries,
  kisCatalogBody,
  kisSubscriptionChangeBody,
  kisSubscriptionsBody,
  pykrxSymbol,
  selectionChangeBody,
  symbolCatalogBody,
  upbitCatalogBody,
  upbitMarket,
  yfinanceSymbol,
} from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import {
  canSyncCatalog,
  changeSubscription,
  fetchCatalog,
  fetchSubscribed,
  scopeKey,
  SUBSCRIPTION_SOURCES,
  syncCatalog,
  type SourceScope,
} from "./subscription-sources"

afterEach(() => {
  vi.unstubAllGlobals()
})

const KIS: SourceScope = { source: "kis", mode: "paper" }
const scopeOf = (source: SourceScope["source"]): SourceScope => ({ source, mode: "" })
const NO_SEARCH = { query: "", market: "" }

describe("소스 표 — 같은 틀이 쓰는 다섯 소스", () => {
  it("KIS 실시간·Upbit·일봉 pykrx·일봉 yfinance·거시 FRED 다섯 개다", () => {
    expect(SUBSCRIPTION_SOURCES).toEqual(["kis", "upbit", "pykrx", "yfinance", "fred"])
  })

  it("scopeKey 는 KIS 만 모드를 포함한다", () => {
    expect(scopeKey(KIS)).toBe("kis:paper")
    expect(scopeKey({ source: "kis", mode: "live" })).toBe("kis:live")
    expect(scopeKey(scopeOf("upbit"))).toBe("upbit")
  })

  it("카탈로그 동기화는 Upbit·pykrx·FRED 만(yfinance·KIS 는 서버에 없음)", () => {
    expect(SUBSCRIPTION_SOURCES.filter(canSyncCatalog)).toEqual(["upbit", "pykrx", "fred"])
  })
})

describe("fetchCatalog — 소스별 카탈로그", () => {
  it("KIS: symbols/catalog 에 query·mode·channel=ws·limit 을 보내고 구독 여부는 모른다(null)", async () => {
    const fetchMock = stubFetchRoutes({
      "/api/kis/symbols/catalog": kisCatalogBody(["005930", "삼성전자", "KOSPI"]),
    })

    const page = await fetchCatalog(KIS, { query: "삼성", market: "" }, undefined)

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      `/api/kis/symbols/catalog?query=${encodeURIComponent("삼성")}&mode=paper&channel=ws&limit=500`
    )
    expect(page.items).toEqual([{ code: "005930", name: "삼성전자", market: "KOSPI", subscribed: null }])
    expect(page).toMatchObject({ returnedCount: 1, totalCatalogCount: 2500, totalSubscribedCount: 2 })
  })

  it("Upbit: enabled 가 구독 여부", async () => {
    const fetchMock = stubFetchRoutes({
      "/api/upbit/markets/catalog": upbitCatalogBody(
        upbitMarket("KRW-BTC", "비트코인", true),
        upbitMarket("KRW-ETH", "이더리움", false)
      ),
    })

    const page = await fetchCatalog(scopeOf("upbit"), NO_SEARCH, undefined)

    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/upbit/markets/catalog?query=&limit=500")
    expect(page.items).toEqual([
      { code: "KRW-BTC", name: "비트코인", market: "KRW", subscribed: true },
      { code: "KRW-ETH", name: "이더리움", market: "KRW", subscribed: false },
    ])
  })

  it("pykrx: symbols/catalog, yfinance: ticker 가 코드", async () => {
    stubFetchRoutes({
      "/api/pykrx/symbols/catalog": symbolCatalogBody(pykrxSymbol("005930", "삼성전자", true)),
      "/api/yfinance/symbols/catalog": symbolCatalogBody(yfinanceSymbol("AAPL", "Apple", false)),
    })

    expect((await fetchCatalog(scopeOf("pykrx"), NO_SEARCH, undefined)).items).toEqual([
      { code: "005930", name: "삼성전자", market: "KOSPI", subscribed: true },
    ])
    expect((await fetchCatalog(scopeOf("yfinance"), NO_SEARCH, undefined)).items).toEqual([
      { code: "AAPL", name: "Apple", market: "US", subscribed: false },
    ])
  })

  it("FRED: series/catalog, seriesId·title·category 가 코드·이름·시장 칸", async () => {
    stubFetchRoutes({
      "/api/fred/series/catalog": symbolCatalogBody(fredSeries("DGS10", "10-Year Treasury", true)),
    })

    expect((await fetchCatalog(scopeOf("fred"), NO_SEARCH, undefined)).items).toEqual([
      { code: "DGS10", name: "10-Year Treasury", market: "Interest Rates", subscribed: true },
    ])
  })

  it("항목에 필드가 빠지거나 형이 다르면 응답 형식 오류로 거부한다(RISK-10, 영역 에러)", async () => {
    stubFetchRoutes({
      "/api/kis/symbols/catalog": kisCatalogBody(["005930", "삼성전자", "KOSPI"]).replace('"symbol":"005930",', ""),
    })
    await expect(fetchCatalog(KIS, NO_SEARCH, undefined)).rejects.toMatchObject({ kind: "decode" })

    stubFetchRoutes({
      "/api/upbit/markets/catalog": upbitCatalogBody(upbitMarket("KRW-BTC", "비트코인", true)).replace(
        '"enabled":true',
        '"enabled":"yes"'
      ),
    })
    await expect(fetchCatalog(scopeOf("upbit"), NO_SEARCH, undefined)).rejects.toMatchObject({ kind: "decode" })
  })

  it("items 가 배열이 아니면 개수 필드가 모두 있어도 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      "/api/kis/symbols/catalog": '{"items":"none","returnedCount":0,"totalCatalogCount":1,"totalSubscribedCount":0}',
    })

    await expect(fetchCatalog(KIS, NO_SEARCH, undefined)).rejects.toMatchObject({ kind: "decode" })
  })

  it.each(["returnedCount", "totalCatalogCount", "totalSubscribedCount"])(
    "items 는 정상이어도 %s 하나만 빠지면 응답 형식 오류로 거부한다(없는 개수를 0으로 보이지 않음)",
    async (field) => {
      const body = kisCatalogBody(["005930", "삼성전자", "KOSPI"]).replace(new RegExp(`"${field}":\\d+,?`), "")
      stubFetchRoutes({ "/api/kis/symbols/catalog": body })

      await expect(fetchCatalog(KIS, NO_SEARCH, undefined)).rejects.toMatchObject({ kind: "decode" })
    }
  )

  it("본문이 배열이면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ "/api/kis/symbols/catalog": "[]" })

    await expect(fetchCatalog(KIS, NO_SEARCH, undefined)).rejects.toMatchObject({ kind: "decode" })
  })
})

describe("fetchCatalog — 시장 필터는 서버 파라미터로(500건으로 자르기 전에 거름)", () => {
  it.each([
    ["kis", KIS, "/api/kis/symbols/catalog", "KOSDAQ", "market=KOSDAQ", kisCatalogBody(["035720", "카카오", "KOSDAQ"])],
    ["upbit", scopeOf("upbit"), "/api/upbit/markets/catalog", "KRW", "marketGroup=KRW", upbitCatalogBody(upbitMarket("KRW-BTC", "비트코인", true))],
    ["pykrx", scopeOf("pykrx"), "/api/pykrx/symbols/catalog", "KOSPI", "market=KOSPI", symbolCatalogBody(pykrxSymbol("005930", "삼성전자", true))],
    ["yfinance", scopeOf("yfinance"), "/api/yfinance/symbols/catalog", "US", "market=US", symbolCatalogBody(yfinanceSymbol("AAPL", "Apple", true))],
    ["fred", scopeOf("fred"), "/api/fred/series/catalog", "Interest Rates", `category=${encodeURIComponent("Interest Rates")}`, symbolCatalogBody(fredSeries("DGS10", "10-Year", true))],
  ] as const)("%s: 시장 필터를 소스의 서버 파라미터로 보낸다", async (_name, scope, route, market, param, body) => {
    const fetchMock = stubFetchRoutes({ [route]: body })

    await fetchCatalog(scope, { query: "가", market }, undefined)

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain(`&${param}`)
    expect(url).toContain(`query=${encodeURIComponent("가")}`)
    expect(url).toContain("limit=500")
  })

  it("시장이 비어 있으면 시장 파라미터를 보내지 않는다(전체)", async () => {
    const fetchMock = stubFetchRoutes({ "/api/upbit/markets/catalog": upbitCatalogBody() })

    await fetchCatalog(scopeOf("upbit"), NO_SEARCH, undefined)

    expect(String(fetchMock.mock.calls[0][0])).not.toMatch(/marketGroup|[?&]market=/)
  })
})

describe("fetchSubscribed — 구독 중 목록", () => {
  it("KIS: ws/subscriptions 의 모드별 목록에서 그 모드 코드만(이름·시장은 모름)", async () => {
    stubFetchRoutes({
      "/api/kis/ws/subscriptions": kisSubscriptionsBody({ paper: ["005930", "000660"], live: ["035420"] }),
    })

    expect(await fetchSubscribed(KIS, undefined)).toEqual([
      { code: "005930", name: null, market: null, subscribed: true },
      { code: "000660", name: null, market: null, subscribed: true },
    ])
  })

  it("KIS: 응답에 그 모드가 없으면 빈 목록(없는 구독을 지어내지 않음)", async () => {
    stubFetchRoutes({ "/api/kis/ws/subscriptions": kisSubscriptionsBody({ live: ["035420"] }) })

    expect(await fetchSubscribed(KIS, undefined)).toEqual([])
  })

  it("KIS: 모드 값이 배열이 아니거나 문자열이 아닌 항목이 있으면 응답 형식 오류", async () => {
    stubFetchRoutes({ "/api/kis/ws/subscriptions": '{"paper":"005930"}' })
    await expect(fetchSubscribed(KIS, undefined)).rejects.toMatchObject({ kind: "decode" })

    stubFetchRoutes({ "/api/kis/ws/subscriptions": '{"paper":[true]}' })

    await expect(fetchSubscribed(KIS, undefined)).rejects.toMatchObject({ kind: "decode" })
  })

  it("Upbit·pykrx·yfinance·FRED: subscriptions 경로(selections 와 같은 처리의 별칭은 쓰지 않음)", async () => {
    const fetchMock = stubFetchRoutes({
      "/api/upbit/markets/subscriptions": `[${upbitMarket("KRW-BTC", "비트코인", true)}]`,
      "/api/pykrx/symbols/subscriptions": `[${pykrxSymbol("005930", "삼성전자", true)}]`,
      "/api/yfinance/symbols/subscriptions": `[${yfinanceSymbol("AAPL", "Apple", true)}]`,
      "/api/fred/series/subscriptions": `[${fredSeries("DGS10", "10-Year", true)}]`,
    })

    const codes = await Promise.all(
      (["upbit", "pykrx", "yfinance", "fred"] as const).map(async (source) =>
        (await fetchSubscribed(scopeOf(source), undefined)).map((row) => row.code)
      )
    )

    expect(codes).toEqual([["KRW-BTC"], ["005930"], ["AAPL"], ["DGS10"]])
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      "/api/upbit/markets/subscriptions",
      "/api/pykrx/symbols/subscriptions",
      "/api/yfinance/symbols/subscriptions",
      "/api/fred/series/subscriptions",
    ])
  })

  it("본문이 배열이 아니면 응답 형식 오류", async () => {
    stubFetchRoutes({ "/api/upbit/markets/subscriptions": "{}" })

    await expect(fetchSubscribed(scopeOf("upbit"), undefined)).rejects.toMatchObject({ kind: "decode" })
  })
})

type Call = { url: string; method: string; body: unknown }

function recordCalls(route: string, responseBody: string) {
  const calls: Call[] = []
  stubFetchRoutes({
    [route]: (url, init) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) })
      return jsonResponse(responseBody)
    },
  })
  return calls
}

describe("changeSubscription — 구독·해지", () => {
  it("KIS: ws/subscriptions 에 POST {mode, symbol}(서버가 실제 WebSocket 구독까지 보냄)", async () => {
    const calls = recordCalls("/api/kis/ws/subscriptions", kisSubscriptionChangeBody("added"))

    const status = await changeSubscription(KIS, "subscribe", "005930")

    expect(status).toBe("added")
    expect(calls).toEqual([{ url: "/api/kis/ws/subscriptions", method: "POST", body: { mode: "paper", symbol: "005930" } }])
  })

  it("KIS 해지: 같은 경로에 DELETE {mode, symbol}", async () => {
    const calls = recordCalls("/api/kis/ws/subscriptions", kisSubscriptionChangeBody("removed"))

    expect(await changeSubscription(KIS, "unsubscribe", "005930")).toBe("removed")
    expect(calls[0]).toMatchObject({ method: "DELETE", body: { mode: "paper", symbol: "005930" } })
  })

  it.each([
    ["upbit", "/api/upbit/markets/subscriptions", { market: "KRW-BTC" }, "market"],
    ["pykrx", "/api/pykrx/symbols/subscriptions", { symbol: "KRW-BTC" }, "symbol"],
    ["yfinance", "/api/yfinance/symbols/subscriptions", { ticker: "KRW-BTC" }, "ticker"],
    ["fred", "/api/fred/series/subscriptions", { seriesId: "KRW-BTC" }, "seriesId"],
  ] as const)("%s: subscriptions 경로에 소스마다 다른 요청 키로 POST·DELETE", async (source, route, body, key) => {
    const calls = recordCalls(route, selectionChangeBody("added", key, "KRW-BTC"))

    await changeSubscription(scopeOf(source), "subscribe", "KRW-BTC")
    await changeSubscription(scopeOf(source), "unsubscribe", "KRW-BTC")

    expect(calls).toEqual([
      { url: route, method: "POST", body },
      { url: route, method: "DELETE", body },
    ])
  })

  it("200 이어도 상태 문자열(limit_exceeded·not_in_catalog 등)은 그대로 돌려준다(판정은 화면 쪽)", async () => {
    recordCalls("/api/kis/ws/subscriptions", kisSubscriptionChangeBody("limit_exceeded"))

    expect(await changeSubscription(KIS, "subscribe", "005930")).toBe("limit_exceeded")
  })

  it("응답에 status 가 없으면 응답 형식 오류로 거부한다(성공으로 단정하지 않음)", async () => {
    stubFetchRoutes({ "/api/upbit/markets/subscriptions": '{"market":"KRW-BTC"}' })

    await expect(changeSubscription(scopeOf("upbit"), "subscribe", "KRW-BTC")).rejects.toMatchObject({
      kind: "decode",
    })
  })

  it("서버 오류(5xx)는 ApiError 로 던진다", async () => {
    stubFetchRoutes({ "/api/upbit/markets/subscriptions": () => jsonResponse('{"status":500,"error":"x","code":"C","message":"m","path":"/","timestamp":"t"}', 500) })

    await expect(changeSubscription(scopeOf("upbit"), "subscribe", "KRW-BTC")).rejects.toMatchObject({
      kind: "http",
      status: 500,
    })
  })
})

describe("syncCatalog — 카탈로그 동기화", () => {
  it("Upbit: POST catalog/sync, 처리 건수를 받는다", async () => {
    const calls = recordCalls("/api/upbit/markets/catalog/sync", '{"status":"synced","processed":120}')

    const result = await syncCatalog("upbit")

    expect(calls).toEqual([{ url: "/api/upbit/markets/catalog/sync", method: "POST", body: undefined }])
    expect(result).toEqual([{ label: "처리", count: 120 }])
  })

  it("pykrx: affectedRows, FRED: processedCategories·upsertedSeries", async () => {
    stubFetchRoutes({
      "/api/pykrx/symbols/catalog/sync": '{"status":"synced","affectedRows":2500}',
      "/api/fred/series/catalog/sync": '{"status":"synced","processedCategories":30,"upsertedSeries":900}',
    })

    expect(await syncCatalog("pykrx")).toEqual([{ label: "반영", count: 2500 }])
    expect(await syncCatalog("fred")).toEqual([
      { label: "카테고리", count: 30 },
      { label: "시리즈", count: 900 },
    ])
  })

  it("status 가 synced 가 아니면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ "/api/upbit/markets/catalog/sync": '{"status":"failed","processed":0}' })

    await expect(syncCatalog("upbit")).rejects.toMatchObject({ kind: "decode" })
  })
})
