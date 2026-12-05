import { afterEach, describe, expect, it, vi } from "vitest"

import { requireDecimal } from "@/shared/lib/decimal"
import { dailyBalance, listBody } from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import {
  dailyBalanceRange,
  fetchDailyBalances,
  latestDailyBalance,
  sortDailyBalancesAscending,
  type DailyBalance,
} from "./daily-balances"
import { ApiError } from "./error"

afterEach(() => {
  vi.unstubAllGlobals()
})

const ROUTE = "/api/accounts/1/daily-balances"

describe("fetchDailyBalances — GET /api/accounts/{id}/daily-balances (접두사 /api, /api/v1 아님)", () => {
  it("fromDate·toDate 쿼리로 요청하고 숫자 토큰을 원문 그대로 받는다", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: listBody(dailyBalance()) })

    const rows = await fetchDailyBalances(1, { fromDate: "2025-11-15", toDate: "2026-11-15" })

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      `${ROUTE}?fromDate=2025-11-15&toDate=2026-11-15`
    )
    expect(rows).toEqual([
      {
        businessDate: "2026-11-14",
        cashBalance: "900000.5",
        stockMarketValue: "710000",
        totalAssetValue: "1610000.5",
        pnlAmount: "610000.5",
        pnlRate: "0.610001",
      },
    ])
  })

  it("1E-8·20자리 정수도 자릿수 손실 없이 평문으로 받는다", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(
        dailyBalance({ pnlRate: "1E-8", totalAssetValue: "12345678901234567890.12" })
      ),
    })

    const [row] = await fetchDailyBalances(1, { fromDate: "2025-11-15", toDate: "2026-11-15" })

    expect(row.pnlRate).toBe("0.00000001")
    expect(row.totalAssetValue).toBe("12345678901234567890.12")
  })

  it("기준일이 문자열이 아니면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(dailyBalance({ businessDate: "[2026,11,14]" })),
    })

    await expect(
      fetchDailyBalances(1, { fromDate: "2025-11-15", toDate: "2026-11-15" })
    ).rejects.toBeInstanceOf(ApiError)
  })
})

describe("latestDailyBalance — 마지막 행(DEC-06)", () => {
  const row = (businessDate: string): DailyBalance => ({
    businessDate,
    cashBalance: requireDecimal("1"),
    stockMarketValue: requireDecimal("1"),
    totalAssetValue: requireDecimal("2"),
    pnlAmount: requireDecimal("0"),
    pnlRate: "0" as DailyBalance["pnlRate"],
  })

  it("서버가 정렬해 주지 않아도 기준일이 가장 늦은 행을 고른다", () => {
    const rows = [row("2026-11-10"), row("2026-11-14"), row("2026-11-12")]

    expect(latestDailyBalance(rows)?.businessDate).toBe("2026-11-14")
  })

  it("행이 없으면 null(빈 상태)", () => {
    expect(latestDailyBalance([])).toBeNull()
  })
})

describe("sortDailyBalancesAscending — 자산 추이 점 순서(서버 정렬 보장 없음)", () => {
  const row = (businessDate: string, totalAssetValue = "2"): DailyBalance => ({
    businessDate,
    cashBalance: requireDecimal("1"),
    stockMarketValue: requireDecimal("1"),
    totalAssetValue: requireDecimal(totalAssetValue),
    pnlAmount: requireDecimal("0"),
    pnlRate: "0" as DailyBalance["pnlRate"],
  })

  it("기준일 오름차순(문자열 날짜 비교)으로 정렬한 새 배열을 돌려준다", () => {
    const rows = [row("2026-11-14"), row("2026-02-03"), row("2026-11-02")]

    const sorted = sortDailyBalancesAscending(rows)

    expect(sorted.map((item) => item.businessDate)).toEqual(["2026-02-03", "2026-11-02", "2026-11-14"])
    expect(rows.map((item) => item.businessDate)).toEqual(["2026-11-14", "2026-02-03", "2026-11-02"])
  })

  it("행이 없으면 빈 배열", () => {
    expect(sortDailyBalancesAscending([])).toEqual([])
  })
})

describe("dailyBalanceRange — 조회 구간", () => {
  it("오늘(현지 날짜)까지 1년 전부터", () => {
    expect(dailyBalanceRange(new Date(2026, 10, 15, 0, 30, 0))).toEqual({
      fromDate: "2025-11-15",
      toDate: "2026-11-15",
    })
  })
})
