import { afterEach, describe, expect, it, vi } from "vitest"

import { catalogSearchBody, catalogSymbol, krSymbol } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { fetchKrSymbols, fetchOverseasSymbols, SYMBOL_LIST_LIMIT } from "./symbols"

afterEach(() => {
  vi.unstubAllGlobals()
})

const KR_ROUTE = "/api/symbols/kr"
const CATALOG_ROUTE = "/api/yfinance/symbols/search"

const paramsOf = (call: unknown[]) => new URL(String(call[0]), "http://host").searchParams

describe("fetchKrSymbols — GET /api/symbols/kr", () => {
  it("검색어(앞뒤 공백 제거)와 목록 상한을 쿼리로 보내고 {symbol,name,market} 을 종목 항목으로 바꾼다", async () => {
    const fetchMock = stubFetchRoutes({
      [KR_ROUTE]: () => jsonResponse(`[${krSymbol("005930", "삼성전자")},${krSymbol("035720", "카카오", "KOSDAQ")}]`),
    })

    const entries = await fetchKrSymbols(" 삼성 ")

    const params = paramsOf(fetchMock.mock.calls[0])
    expect(params.get("query")).toBe("삼성")
    expect(params.get("limit")).toBe(String(SYMBOL_LIST_LIMIT))
    expect(entries).toEqual([
      { ticker: "005930", name: "삼성전자", marketLabel: "KOSPI", marketType: "KOSPI" },
      { ticker: "035720", name: "카카오", marketLabel: "KOSDAQ", marketType: "KOSDAQ" },
    ])
  })

  it("주문 시장으로 옮길 수 없는 시장 값은 marketType null(선택 불가)로 두고 목록 전체를 막지 않는다", async () => {
    stubFetchRoutes({ [KR_ROUTE]: () => jsonResponse(`[${krSymbol("111111", "코넥스종목", "KONEX")}]`) })

    await expect(fetchKrSymbols("")).resolves.toEqual([
      { ticker: "111111", name: "코넥스종목", marketLabel: "KONEX", marketType: null },
    ])
  })

  it("필수 필드가 없으면 해독 오류로 올린다", async () => {
    stubFetchRoutes({ [KR_ROUTE]: () => jsonResponse('[{"symbol":"005930"}]') })

    await expect(fetchKrSymbols("")).rejects.toMatchObject({ kind: "decode" })
  })
})

describe("fetchOverseasSymbols — GET /api/yfinance/symbols/search", () => {
  it("카탈로그 전체(status=all)를 검색어·상한과 함께 요청하고 items 를 종목 항목으로 바꾼다", async () => {
    const fetchMock = stubFetchRoutes({
      [CATALOG_ROUTE]: () => jsonResponse(catalogSearchBody(catalogSymbol("AAPL", "Apple Inc."))),
    })

    const entries = await fetchOverseasSymbols("apple")

    const params = paramsOf(fetchMock.mock.calls[0])
    expect(params.get("query")).toBe("apple")
    expect(params.get("status")).toBe("all")
    expect(params.get("limit")).toBe(String(SYMBOL_LIST_LIMIT))
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ ticker: "AAPL", name: "Apple Inc.", marketLabel: "US" })
  })

  it("카탈로그의 시장 값(US·INDEX)은 주문 시장(NASDAQ·NYSE)을 가리지 못해 marketType 을 추측하지 않고 null 로 둔다", async () => {
    stubFetchRoutes({
      [CATALOG_ROUTE]: () =>
        jsonResponse(
          catalogSearchBody(catalogSymbol("AAPL", "Apple Inc.", "US"), catalogSymbol("^GSPC", "S&P 500", "INDEX"))
        ),
    })

    const entries = await fetchOverseasSymbols("")

    expect(entries.map((entry) => entry.marketType)).toEqual([null, null])
  })

  it("items 가 없는 본문은 해독 오류로 올린다", async () => {
    stubFetchRoutes({ [CATALOG_ROUTE]: () => jsonResponse('{"returnedCount":0}') })

    await expect(fetchOverseasSymbols("")).rejects.toMatchObject({ kind: "decode" })
  })
})
