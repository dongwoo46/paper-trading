import { afterEach, describe, expect, it, vi } from "vitest"

import { marketFeatureBody } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { ApiError } from "./error"
import { fetchCurrentPrice } from "./market-price"

afterEach(() => {
  vi.unstubAllGlobals()
})

const ROUTE = "/api/market/features/005930"

describe("fetchCurrentPrice — GET /api/market/features/{symbol}", () => {
  it("1분 구간만 요청해 종가를 현재가, asOf 를 기준 시각으로 돌려준다", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: marketFeatureBody() })

    const price = await fetchCurrentPrice("005930")

    expect(String(fetchMock.mock.calls[0][0])).toBe(`${ROUTE}?windows=1m`)
    expect(price).toEqual({ price: "71000.5000", asOf: "2026-11-15T01:02:03.123Z" })
  })

  it("종목 코드를 주소에 안전하게 넣는다", async () => {
    const fetchMock = stubFetchRoutes({ "/api/market/features/A%2FB": marketFeatureBody() })

    await fetchCurrentPrice("A/B")

    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/market/features/A%2FB?windows=1m")
  })

  it("시세가 없으면(404) 오류가 아니라 null 이다(EDGE-06 현재가 없음)", async () => {
    stubFetchRoutes({
      [ROUTE]: () => jsonResponse('{"status":404,"error":"Not Found","message":"snapshot not found"}', 404),
    })

    expect(await fetchCurrentPrice("005930")).toBeNull()
  })

  it("404 밖의 실패는 그대로 올린다", async () => {
    stubFetchRoutes({
      [ROUTE]: () => jsonResponse('{"status":409,"error":"Conflict","message":"inconsistent"}', 409),
    })

    await expect(fetchCurrentPrice("005930")).rejects.toMatchObject({ status: 409 })
  })

  it("features 가 비면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      [ROUTE]: marketFeatureBody().replace(/"features":\[.*\]\}$/, '"features":[]}'),
    })

    await expect(fetchCurrentPrice("005930")).rejects.toBeInstanceOf(ApiError)
  })
})
