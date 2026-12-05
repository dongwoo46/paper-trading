import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_INACTIVE_LOCAL,
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  ACCOUNT_UPBIT_LIVE,
  accountListBody,
} from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { fetchSelectableAccounts, isSelectableMode, SELECTABLE_MODES } from "./accounts"
import { ApiError } from "./error"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("fetchSelectableAccounts — GET /api/v1/accounts", () => {
  it("LOCAL·KIS_PAPER 계좌만 고르고 KIS_LIVE·UPBIT_LIVE 는 뺀다(AS-06)", async () => {
    stubFetchRoutes({
      "/api/v1/accounts": accountListBody(
        ACCOUNT_LOCAL,
        ACCOUNT_KIS_LIVE,
        ACCOUNT_KIS_PAPER,
        ACCOUNT_UPBIT_LIVE
      ),
    })

    const accounts = await fetchSelectableAccounts()

    expect(accounts).toEqual([
      { id: 1, accountName: "로컬 주식", tradingMode: "LOCAL", isActive: true },
      { id: 2, accountName: "KIS 모의", tradingMode: "KIS_PAPER", isActive: true },
    ])
  })

  it("비활성 계좌도 목록에 둔다(비활성 처리는 화면 몫, EDGE-04)", async () => {
    stubFetchRoutes({
      "/api/v1/accounts": accountListBody(ACCOUNT_INACTIVE_LOCAL),
    })

    expect(await fetchSelectableAccounts()).toEqual([
      { id: 5, accountName: "정리한 계좌", tradingMode: "LOCAL", isActive: false },
    ])
  })

  it("아직 모르는 거래 모드(예: 토스 연동 뒤 새 값)는 오류 없이 뺀다", async () => {
    stubFetchRoutes({
      "/api/v1/accounts": accountListBody(
        ACCOUNT_LOCAL.replace('"tradingMode":"LOCAL"', '"tradingMode":"TOSS_LIVE"')
      ),
    })

    expect(await fetchSelectableAccounts()).toEqual([])
  })

  it("id 가 없거나 모양이 틀리면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": '[{"accountName":"x"}]' })

    await expect(fetchSelectableAccounts()).rejects.toMatchObject({
      kind: "decode",
    })
  })

  it("서버 오류는 ApiError 로 던진다", async () => {
    stubFetchRoutes({
      "/api/v1/accounts": () => ({
        ok: false,
        status: 500,
        text: async () => '{"status":500,"code":"INTERNAL","message":"실패"}',
      }),
    })

    await expect(fetchSelectableAccounts()).rejects.toBeInstanceOf(ApiError)
  })
})

describe("선택 가능한 모드 판별(AS-06) — 계좌 카드·상세가 같은 목록을 씀", () => {
  it("LOCAL·KIS_PAPER 만 선택 가능이고 실계좌·모르는 모드는 아니다", () => {
    expect(SELECTABLE_MODES).toEqual(["LOCAL", "KIS_PAPER"])
    expect(["LOCAL", "KIS_PAPER"].map(isSelectableMode)).toEqual([true, true])
    expect(["KIS_LIVE", "UPBIT_LIVE", "TOSS_LIVE", "", "local"].map(isSelectableMode)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ])
  })
})
