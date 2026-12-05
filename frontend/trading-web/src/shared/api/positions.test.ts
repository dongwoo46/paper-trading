import { afterEach, describe, expect, it, vi } from "vitest"

import { listBody, position } from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { ApiError } from "./error"
import { fetchPositions } from "./positions"

afterEach(() => {
  vi.unstubAllGlobals()
})

const ROUTE = "/api/v1/accounts/1/positions"

describe("fetchPositions — GET /api/v1/accounts/{id}/positions", () => {
  it("수량·잠금 수량·단가·평가금액을 숫자 토큰 원문 그대로 문자열로 받는다", async () => {
    stubFetchRoutes({ [ROUTE]: listBody(position()) })

    expect(await fetchPositions(1)).toEqual([
      {
        ticker: "005930",
        marketType: "KOSPI",
        quantity: "10",
        orderableQuantity: "7",
        lockedQuantity: "3",
        avgBuyPrice: "70000.5000",
        currentPrice: "71000",
        evaluationAmount: "710000",
        unrealizedPnl: "9995.0000",
        returnRate: "0.014286",
        priceSource: "REDIS_LIVE",
        priceUpdatedAt: "2026-11-15T01:02:03Z",
      },
    ])
  })

  it("지수 표기·20자리 정수도 자릿수 손실 없이 평문으로 받는다", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(
        position({ quantity: "1E-8", avgBuyPrice: "12345678901234567890.12" })
      ),
    })

    const [row] = await fetchPositions(1)

    expect(row.quantity).toBe("0.00000001")
    expect(row.avgBuyPrice).toBe("12345678901234567890.12")
  })

  it("현재가·평가금액·손익·수익률이 null 이면 null 로 둔다(EDGE-06)", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(
        position({
          currentPrice: "null",
          evaluationAmount: "null",
          unrealizedPnl: "null",
          returnRate: "null",
          priceSource: '"UNKNOWN"',
          priceUpdatedAt: "null",
        })
      ),
    })

    const [row] = await fetchPositions(1)

    expect(row.currentPrice).toBeNull()
    expect(row.evaluationAmount).toBeNull()
    expect(row.unrealizedPnl).toBeNull()
    expect(row.returnRate).toBeNull()
    expect(row.priceSource).toBe("UNKNOWN")
    expect(row.priceUpdatedAt).toBeNull()
  })

  it("포지션이 없으면 빈 배열", async () => {
    stubFetchRoutes({ [ROUTE]: "[]" })

    expect(await fetchPositions(1)).toEqual([])
  })

  it("모르는 가격 출처는 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(position({ priceSource: '"KIS_WS"' })),
    })

    await expect(fetchPositions(1)).rejects.toBeInstanceOf(ApiError)
  })

  it("잠금 수량 필드가 없으면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(position()).replace('"lockedQuantity":3,', ""),
    })

    await expect(fetchPositions(1)).rejects.toBeInstanceOf(ApiError)
  })
})
