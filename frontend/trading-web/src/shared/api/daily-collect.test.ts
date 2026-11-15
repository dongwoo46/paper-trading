import { afterEach, describe, expect, it, vi } from "vitest"

import { collectDailyBody } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { collectDaily, DAILY_COLLECT_TIMEOUT_MS } from "./daily-collect"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const ROUTE = "/api-quant/collect/daily"

describe("collectDaily — POST /api-quant/collect/daily (quant-worker)", () => {
  it("provider 만 보내고(구간은 서버 기본값) 성공·실패 건수를 받는다", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: collectDailyBody() })

    const result = await collectDaily("pykrx")

    expect(fetchMock.mock.calls[0][1]?.method).toBe("POST")
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ provider: "pykrx" })
    expect(result).toEqual({
      symbols: 10,
      successSymbols: 8,
      failedSymbols: 2,
      totalRowsInserted: 12345,
      start: "2010-01-01",
      end: "2026-11-15",
    })
  })

  it("yfinance 도 같은 경로", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: collectDailyBody({ provider: '"yfinance"' }) })

    await collectDaily("yfinance")

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ provider: "yfinance" })
  })

  it("건수 필드가 없거나 형이 다르면 응답 형식 오류로 거부한다(없는 건수를 0건으로 보이지 않음)", async () => {
    stubFetchRoutes({ [ROUTE]: collectDailyBody({ success_symbols: '"많음"' }) })

    await expect(collectDaily("pykrx")).rejects.toMatchObject({ kind: "decode" })
  })

  it("FastAPI 오류 {detail} 는 ApiError(500)로 던진다", async () => {
    stubFetchRoutes({ [ROUTE]: () => jsonResponse('{"detail":"boom"}', 500) })

    await expect(collectDaily("pykrx")).rejects.toMatchObject({ kind: "http", status: 500, service: "quant-worker" })
  })

  it("제한 시간은 5분(300000ms)이고 그 직전까지는 기다리다 정확히 5분에 network 오류(서버가 받았는지 모름)로 끝난다", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)))
    const FIVE_MINUTES = 300_000
    expect(DAILY_COLLECT_TIMEOUT_MS).toBe(FIVE_MINUTES)

    let settled = false
    const pending = collectDaily("pykrx")
    const assertion = expect(pending).rejects.toMatchObject({ kind: "network" })
    pending.catch(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(FIVE_MINUTES - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)

    await assertion
    expect(settled).toBe(true)
  })
})
