import { afterEach, describe, expect, it, vi } from "vitest"

import { apiErrorBody, taxSummaryItem } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { ApiError } from "./error"
import {
  fetchTaxSummary,
  isTaxYearUnclosed,
  recalculateTaxSummary,
  recentTaxYears,
  TAX_SUMMARY_YEAR_COUNT,
} from "./tax-summary"

afterEach(() => {
  vi.unstubAllGlobals()
})

// 접두사가 /api (v3 §9-2, /api/v1 아님), TaxSummaryController.kt:21-47
const ROUTE = "/api/accounts/1/tax-summaries/2025"

describe("fetchTaxSummary — GET /api/accounts/{id}/tax-summaries/{year}", () => {
  it("서버 필드를 숫자 토큰 원문 그대로 받는다(1E-8 평문화, 소수 자릿수 보존)", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: taxSummaryItem() })

    const summary = await fetchTaxSummary(1, 2025)

    expect(String(fetchMock.mock.calls[0][0])).toBe(ROUTE)
    expect(summary).toEqual({
      id: 3,
      accountId: 1,
      taxYear: 2025,
      totalRealizedPnl: "1234567.8900",
      taxablePnl: "1200000",
      estimatedTax: "0.00000001",
      status: "DRAFT",
      computedAt: "2026-01-02T03:04:05Z",
    })
  })

  it("20자리 정수·음수 손익을 손실 없이 보존한다", async () => {
    stubFetchRoutes({
      [ROUTE]: taxSummaryItem({ totalRealizedPnl: "-12345678901234567890.1234", status: '"FINAL"' }),
    })

    const summary = await fetchTaxSummary(1, 2025)

    expect(summary?.totalRealizedPnl).toBe("-12345678901234567890.1234")
    expect(summary?.status).toBe("FINAL")
  })

  it("아직 계산된 요약이 없으면(404 TAX_SUMMARY_NOT_FOUND) 오류가 아니라 null 이다", async () => {
    stubFetchRoutes({
      [ROUTE]: () => jsonResponse(apiErrorBody(404, "TAX_SUMMARY_NOT_FOUND"), 404),
    })

    await expect(fetchTaxSummary(1, 2025)).resolves.toBeNull()
  })

  it("계좌가 없다는 404 등 다른 404 는 오류로 올린다(없는 요약으로 오인하지 않음)", async () => {
    stubFetchRoutes({
      [ROUTE]: () => jsonResponse(apiErrorBody(404, "ACCOUNT_NOT_FOUND"), 404),
    })

    await expect(fetchTaxSummary(1, 2025)).rejects.toBeInstanceOf(ApiError)
  })

  it("모르는 상태 값은 응답 형식 오류다(DRAFT·FINAL 만 안다)", async () => {
    stubFetchRoutes({ [ROUTE]: taxSummaryItem({ status: '"READY"' }) })

    await expect(fetchTaxSummary(1, 2025)).rejects.toMatchObject({ kind: "decode" })
  })

  it("서버 오류는 ApiError 로 올린다", async () => {
    stubFetchRoutes({ [ROUTE]: () => jsonResponse(apiErrorBody(500, "X"), 500) })

    await expect(fetchTaxSummary(1, 2025)).rejects.toMatchObject({ status: 500 })
  })
})

describe("recalculateTaxSummary — POST …/tax-summaries/{year}/recalculate", () => {
  it("POST 한 건을 보내고 같은 모양의 결과를 받는다", async () => {
    const fetchMock = stubFetchRoutes({
      [`${ROUTE}/recalculate`]: () => jsonResponse(taxSummaryItem({ status: '"DRAFT"' })),
    })

    const summary = await recalculateTaxSummary(1, 2025, false)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]
    expect(init?.method).toBe("POST")
    expect(JSON.parse(String(init?.body))).toEqual({ force: false })
    expect(summary.taxYear).toBe(2025)
  })

  it("종료되지 않은 과세연도는 force=true 를 싣는다(서버가 force 없이는 거부, TaxSummaryCommandService.kt)", async () => {
    const fetchMock = stubFetchRoutes({
      "/api/accounts/1/tax-summaries/2026/recalculate": () => jsonResponse(taxSummaryItem({ taxYear: "2026" })),
    })

    await recalculateTaxSummary(1, 2026, true)

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ force: true })
  })

  it.each([
    [409, "TAX_SUMMARY_ALREADY_RUNNING"],
    [500, "TAX_SUMMARY_COMPUTE_FAILED"],
    [400, "TAX_YEAR_NOT_CLOSED"],
  ])("서버 거절 %i %s 는 ApiError 로 올린다", async (status, code) => {
    stubFetchRoutes({
      [`${ROUTE}/recalculate`]: () => jsonResponse(apiErrorBody(status, code), status),
    })

    await expect(recalculateTaxSummary(1, 2025, false)).rejects.toMatchObject({ status, code })
  })
})

describe("recentTaxYears — 연도 선택 최근 6년", () => {
  it("올해부터 거꾸로 6개다", () => {
    expect(TAX_SUMMARY_YEAR_COUNT).toBe(6)
    expect(recentTaxYears(2026)).toEqual([2026, 2025, 2024, 2023, 2022, 2021])
  })
})

describe("isTaxYearUnclosed — 아직 끝나지 않은 과세연도(서버가 force 를 요구하는 범위)", () => {
  it("올해와 그 뒤는 true, 지난 연도는 false", () => {
    expect(isTaxYearUnclosed(2026, 2026)).toBe(true)
    expect(isTaxYearUnclosed(2027, 2026)).toBe(true)
    expect(isTaxYearUnclosed(2025, 2026)).toBe(false)
  })
})
