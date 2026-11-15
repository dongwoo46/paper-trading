import { localDateString } from "@/shared/lib/datetime"
import type { DecimalString } from "@/shared/lib/decimal"
import type { RateFraction } from "@/shared/lib/rate"

import {
  decodeArray,
  decodeDecimal,
  decodeObject,
  decodeRateFraction,
  decodeString,
} from "./decode"
import { requestJson } from "./http"

/** PortfolioSnapshotDto.kt DailyBalanceResponse, 손익률은 소수 비율 */
export type DailyBalance = {
  businessDate: string
  cashBalance: DecimalString
  stockMarketValue: DecimalString
  totalAssetValue: DecimalString
  pnlAmount: DecimalString
  pnlRate: RateFraction
}

export type DateRange = { fromDate: string; toDate: string }

const decodeDailyBalances = decodeArray(
  decodeObject<DailyBalance>({
    businessDate: decodeString,
    cashBalance: decodeDecimal,
    stockMarketValue: decodeDecimal,
    totalAssetValue: decodeDecimal,
    pnlAmount: decodeDecimal,
    pnlRate: decodeRateFraction,
  })
)

/** 오늘(현지 날짜)까지 1년, 서버가 구간 필수라 «마지막 행» 을 찾을 만큼만 */
export function dailyBalanceRange(now: Date): DateRange {
  const from = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
  return { fromDate: localDateString(from), toDate: localDateString(now) }
}

/** 정렬 보장이 없어 기준일(ISO 날짜라 문자열 비교가 날짜 순서)이 가장 늦은 행 */
export function latestDailyBalance(rows: readonly DailyBalance[]): DailyBalance | null {
  return rows.reduce<DailyBalance | null>(
    (latest, row) => (latest === null || row.businessDate > latest.businessDate ? row : latest),
    null
  )
}

/** 자산 추이 점 순서용 기준일 오름차순 사본(ISO 날짜라 문자열 비교가 날짜 순서) */
export const sortDailyBalancesAscending = (rows: readonly DailyBalance[]): DailyBalance[] =>
  [...rows].sort((a, b) => (a.businessDate < b.businessDate ? -1 : a.businessDate > b.businessDate ? 1 : 0))

/** GET /api/accounts/{id}/daily-balances, 접두사가 /api/v1 아님(development-plan §4-1 20행) */
export function fetchDailyBalances(
  accountId: number,
  range: DateRange,
  signal?: AbortSignal
): Promise<DailyBalance[]> {
  const query = `fromDate=${range.fromDate}&toDate=${range.toDate}`
  return requestJson(`/api/accounts/${accountId}/daily-balances?${query}`, decodeDailyBalances, {
    signal,
  })
}
