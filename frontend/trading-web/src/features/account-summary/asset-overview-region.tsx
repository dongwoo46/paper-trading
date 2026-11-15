import { useMemo } from "react"

import { useAccountQuery } from "@/features/selected-account/use-account-query"
import {
  dailyBalanceRange,
  fetchDailyBalances,
  latestDailyBalance,
  type DailyBalance,
} from "@/shared/api/daily-balances"
import { queryKeys } from "@/shared/api/query-keys"
import { formatAmount } from "@/shared/lib/money"
import { DataRegion } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

import { useAccountDetail } from "./use-account-detail"

function AssetOverviewContent({ row, currency }: { row: DailyBalance; currency: string }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{row.businessDate} 기준</p>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiItem label="총자산" value={formatAmount(row.totalAssetValue, currency)} />
        <KpiItem label="평가금액" value={formatAmount(row.stockMarketValue, currency)} />
      </div>
    </div>
  )
}

/** 자산 현황 영역(v3 §5-2·DEC-06): 일별 잔고 마지막 행을 기준일과 함께, 없으면 빈 상태. 통화는 계좌 기준통화 */
// pnlAmount·pnlRate 미표시 — 서버 뜻이 «총자산 − 예수금»이라 손익·수익률 라벨과 다름(사용자 결정 2026-11-15, API 대기)
export function AssetOverviewRegion() {
  const balances = useAccountQuery(queryKeys.dailyBalances, (accountId, signal) =>
    fetchDailyBalances(accountId, dailyBalanceRange(new Date()), signal)
  )
  const detail = useAccountDetail()
  const latest = useMemo(
    () => (balances.data === undefined ? null : latestDailyBalance(balances.data)),
    [balances.data]
  )
  const failed = balances.status === "error" ? balances : detail.status === "error" ? detail : null
  // 둘 다 받아 둔 데이터가 있을 때만 갱신 실패 중에도 표를 남김
  const hasBothData = balances.data !== undefined && detail.data !== undefined
  const isPending = balances.status === "pending" || detail.status === "pending"

  return (
    <DataRegion
      title="자산 현황"
      status={failed !== null ? "error" : isPending ? "pending" : "success"}
      isEmpty={latest === null}
      emptyMessage="일별 잔고가 없어 표시할 수 없습니다"
      error={failed?.error}
      staleSince={hasBothData ? failed?.dataUpdatedAt : undefined}
      onRetry={() => void failed?.refetch()}
    >
      {latest !== null && detail.data !== undefined && (
        <AssetOverviewContent row={latest} currency={detail.data.baseCurrency} />
      )}
    </DataRegion>
  )
}
