import type { DecimalString } from "@/shared/lib/decimal"

import {
  decodeDecimal,
  decodeObject,
  decodeOneOf,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { ApiError } from "./error"
import { requestJson } from "./http"

/** TaxSummaryStatus.kt 는 DRAFT·FINAL 두 값뿐(계획 문구의 READY·RUNNING·FAILED 는 이 응답에 없음) */
export const TAX_SUMMARY_STATUSES = ["DRAFT", "FINAL"] as const
export type TaxSummaryStatus = (typeof TAX_SUMMARY_STATUSES)[number]

/** TaxSummaryDto.kt TaxSummaryResponse, 금액은 숫자 토큰 원문 */
export type TaxSummary = {
  id: number
  accountId: number
  taxYear: number
  totalRealizedPnl: DecimalString
  taxablePnl: DecimalString
  estimatedTax: DecimalString
  status: TaxSummaryStatus
  computedAt: string
}

const decodeTaxSummary = decodeObject<TaxSummary>({
  id: decodeSafeInteger,
  accountId: decodeSafeInteger,
  taxYear: decodeSafeInteger,
  totalRealizedPnl: decodeDecimal,
  taxablePnl: decodeDecimal,
  estimatedTax: decodeDecimal,
  status: decodeOneOf(TAX_SUMMARY_STATUSES),
  computedAt: decodeString,
})

export const TAX_SUMMARY_YEAR_COUNT = 6

/** 연도 선택 목록: 올해부터 거꾸로 6년 */
export const recentTaxYears = (currentYear: number): number[] =>
  Array.from({ length: TAX_SUMMARY_YEAR_COUNT }, (_, index) => currentYear - index)

/** 서버는 종료되지 않은 과세연도(올해 이후)의 재계산을 force=true 로만 받고 올해를 UTC 로 정함(TaxSummaryCommandService.kt), 그래서 serverYear 는 UTC 연도 */
export const isTaxYearUnclosed = (taxYear: number, serverYear: number): boolean =>
  taxYear >= serverYear

const taxSummaryUrl = (accountId: number, taxYear: number) =>
  `/api/accounts/${accountId}/tax-summaries/${taxYear}`

/** GET /api/accounts/{id}/tax-summaries/{year}, 접두사가 /api/v1 아님. 아직 계산된 요약이 없으면(404 TAX_SUMMARY_NOT_FOUND) null */
export async function fetchTaxSummary(
  accountId: number,
  taxYear: number,
  signal?: AbortSignal
): Promise<TaxSummary | null> {
  try {
    return await requestJson(taxSummaryUrl(accountId, taxYear), decodeTaxSummary, { signal })
  } catch (error) {
    // 계좌 없음 같은 다른 404 는 «요약 없음» 이 아니라 오류
    if (error instanceof ApiError && error.status === 404 && error.code === "TAX_SUMMARY_NOT_FOUND") {
      return null
    }
    throw error
  }
}

/** POST …/recalculate, 서버가 Settlement 집계로 같은 연도 요약을 다시 만들어 동기로 돌려줌(요약 한 건을 덮어씀) */
export function recalculateTaxSummary(
  accountId: number,
  taxYear: number,
  force: boolean
): Promise<TaxSummary> {
  return requestJson(`${taxSummaryUrl(accountId, taxYear)}/recalculate`, decodeTaxSummary, {
    method: "POST",
    body: { force },
  })
}
