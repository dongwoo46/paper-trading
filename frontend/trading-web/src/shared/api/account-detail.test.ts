import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER_NUMBERED,
  ACCOUNT_LOCAL,
} from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { fetchAccountDetail } from "./account-detail"
import { ApiError } from "./error"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("fetchAccountDetail — GET /api/v1/accounts/{id}", () => {
  it("예수금·가용 예수금·홀드 금액을 숫자 토큰 원문 그대로 문자열로 받는다", async () => {
    stubFetchRoutes({ "/api/v1/accounts/1": ACCOUNT_LOCAL })

    expect(await fetchAccountDetail(1)).toEqual({
      id: 1,
      accountName: "로컬 주식",
      tradingMode: "LOCAL",
      deposit: "1000000",
      availableDeposit: "900000.5",
      lockedDeposit: "99999.5",
      baseCurrency: "KRW",
      externalAccountId: null,
      isActive: true,
    })
  })

  it("계좌번호(externalAccountId) 원문을 그대로 넘긴다(가림은 화면 몫)", async () => {
    stubFetchRoutes({ "/api/v1/accounts/2": ACCOUNT_KIS_PAPER_NUMBERED })

    const detail = await fetchAccountDetail(2)

    expect(detail.externalAccountId).toBe("12345678-01")
    expect(detail.tradingMode).toBe("KIS_PAPER")
  })

  it("금액이 문자열 토큰으로 와도 같은 결과다(D4)", async () => {
    stubFetchRoutes({
      "/api/v1/accounts/1": ACCOUNT_LOCAL.replace('"deposit":1000000', '"deposit":"1000000.0000"'),
    })

    expect((await fetchAccountDetail(1)).deposit).toBe("1000000.0000")
  })

  it("금액 필드가 없으면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      "/api/v1/accounts/1": ACCOUNT_LOCAL.replace('"lockedDeposit":99999.5,', ""),
    })

    await expect(fetchAccountDetail(1)).rejects.toBeInstanceOf(ApiError)
  })
})
