import { useMemo } from "react"

import { useAccountQuery } from "@/features/selected-account/use-account-query"
import {
  dailyBalanceRange,
  fetchDailyBalances,
  latestDailyBalance,
  type DailyBalance,
} from "@/shared/api/daily-balances"
import { queryKeys } from "@/shared/api/query-keys"

/** 선택 계좌의 일별 잔고(오늘까지 1년), 계좌 화면·홈·포트폴리오가 같은 키라 요청 한 건을 공유 */
export const useDailyBalances = () =>
  useAccountQuery(queryKeys.dailyBalances, (accountId, signal) =>
    fetchDailyBalances(accountId, dailyBalanceRange(new Date()), signal)
  )

/** 기준일이 가장 늦은 행(DEC-06), 받은 데이터가 없거나 행이 없으면 null */
export const useLatestBalance = (rows: readonly DailyBalance[] | undefined): DailyBalance | null =>
  useMemo(() => (rows === undefined ? null : latestDailyBalance(rows)), [rows])
