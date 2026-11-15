import { afterEach, describe, expect, it, vi } from "vitest"

import { kisBalanceBody } from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { ApiError } from "./error"
import { fetchKisBalance } from "./kis-balance"

afterEach(() => {
  vi.unstubAllGlobals()
})

const ROUTE = "/api/kis/account/balance"

describe("fetchKisBalance — GET /api/kis/account/balance?accountId&mode", () => {
  it("accountId 와 mode=PAPER 로 요청한다(GET 한 건)", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: kisBalanceBody() })

    await fetchKisBalance(2)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${ROUTE}?accountId=2&mode=PAPER`)
    expect(fetchMock.mock.calls[0][1]?.method ?? "GET").toBe("GET")
  })

  it("불일치 3목록(종목 코드)과 조회 시각을 그대로 받는다", async () => {
    stubFetchRoutes({
      [ROUTE]: kisBalanceBody(
        { missingInLocal: ["000660"], missingInKis: ["005930"], quantityMismatch: ["035420"] },
        [
          { ticker: "000660", quantity: "5" },
          { ticker: "035420", quantity: "12.5000" },
        ]
      ),
    })

    const balance = await fetchKisBalance(2)

    expect(balance.asOf).toBe("2026-11-15T01:05:06+09:00")
    expect(balance.reconciliation).toEqual({
      missingInLocal: ["000660"],
      missingInKis: ["005930"],
      quantityMismatch: ["035420"],
    })
  })

  it("브로커 보유 수량을 숫자 토큰 원문 그대로 문자열로 받는다(차이 계산 없음)", async () => {
    stubFetchRoutes({
      [ROUTE]: kisBalanceBody({}, [
        { ticker: "035420", quantity: "12.5000" },
        { ticker: "000660", quantity: "1E-8" },
      ]),
    })

    const balance = await fetchKisBalance(2)

    expect(balance.positions).toEqual([
      { ticker: "035420", quantity: "12.5000" },
      { ticker: "000660", quantity: "0.00000001" },
    ])
  })

  it("불일치가 없으면 세 목록이 모두 빈 배열", async () => {
    stubFetchRoutes({ [ROUTE]: kisBalanceBody() })

    expect((await fetchKisBalance(2)).reconciliation).toEqual({
      missingInLocal: [],
      missingInKis: [],
      quantityMismatch: [],
    })
  })

  it("reconciliation 이 없으면 응답 형식 오류로 거부한다(없는 것을 «일치» 로 보이지 않음)", async () => {
    stubFetchRoutes({
      [ROUTE]: kisBalanceBody().replace(/,"reconciliation":\{.*\}\}$/, "}"),
    })

    await expect(fetchKisBalance(2)).rejects.toBeInstanceOf(ApiError)
  })
})

describe("fetchKisBalance — 브로커 연동 화면이 쓰는 요약 필드", () => {
  it("예수금·평가금액을 숫자 토큰 원문 그대로 문자열로 받는다(1E-8 평문화, 20자리 보존)", async () => {
    stubFetchRoutes({
      [ROUTE]: kisBalanceBody()
        .replace('"cashBalance":500000', '"cashBalance":12345678901234567890.12')
        .replace('"marketValue":710000,', '"marketValue":1E-8,'),
    })

    const balance = await fetchKisBalance(2)

    expect(balance.cashBalance).toBe("12345678901234567890.12")
    expect(balance.marketValue).toBe("0.00000001")
  })

  it("예수금이 없으면 응답 형식 오류로 거부한다(없는 값을 0원으로 보이지 않음)", async () => {
    stubFetchRoutes({ [ROUTE]: kisBalanceBody().replace('"cashBalance":500000,', "") })

    await expect(fetchKisBalance(2)).rejects.toMatchObject({ kind: "decode" })
  })
})
