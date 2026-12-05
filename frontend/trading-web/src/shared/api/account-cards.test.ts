import { afterEach, describe, expect, it, vi } from "vitest"

import { requireDecimal } from "@/shared/lib/decimal"
import {
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER_NUMBERED,
  ACCOUNT_LOCAL,
  ACCOUNT_UPBIT_LIVE,
  accountListBody,
} from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { fetchAccountCards } from "./account-cards"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("fetchAccountCards — GET /api/v1/accounts (계좌 카드용, 모드 전부)", () => {
  it("선택 목록과 달리 실전 모드 계좌도 거르지 않고 카드 필드를 그대로 옮긴다", async () => {
    stubFetchRoutes({
      "/api/v1/accounts": () =>
        jsonResponse(accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_PAPER_NUMBERED, ACCOUNT_KIS_LIVE, ACCOUNT_UPBIT_LIVE)),
    })

    const cards = await fetchAccountCards()

    expect(cards.map((card) => [card.id, card.tradingMode])).toEqual([
      [1, "LOCAL"],
      [2, "KIS_PAPER"],
      [3, "KIS_LIVE"],
      [4, "UPBIT_LIVE"],
    ])
    expect(cards[1]).toEqual({
      id: 2,
      accountName: "KIS 모의",
      accountType: "STOCK",
      tradingMode: "KIS_PAPER",
      deposit: requireDecimal("1000000"),
      availableDeposit: requireDecimal("900000.5"),
      lockedDeposit: requireDecimal("99999.5"),
      baseCurrency: "KRW",
      externalAccountId: "12345678-01",
      isActive: true,
    })
  })

  it("모르는 모드·유형 값이 와도 목록 전체를 오류로 만들지 않고 문자열 그대로 둔다", async () => {
    stubFetchRoutes({
      "/api/v1/accounts": () =>
        jsonResponse(
          accountListBody(ACCOUNT_LOCAL.replace('"tradingMode":"LOCAL"', '"tradingMode":"NEW_MODE"').replace('"STOCK"', '"FUTURE"'))
        ),
    })

    await expect(fetchAccountCards()).resolves.toMatchObject([{ tradingMode: "NEW_MODE", accountType: "FUTURE" }])
  })

  it("필수 필드가 없으면 해독 오류로 올린다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": () => jsonResponse('[{"id":1}]') })

    await expect(fetchAccountCards()).rejects.toMatchObject({ kind: "decode" })
  })
})
