import { BalanceBasisLine } from "@/features/daily-balance/balance-basis-line"
import { useDailyBalances, useLatestBalance } from "@/features/daily-balance/use-daily-balances"
import { useAccountDetail } from "@/features/account-summary/use-account-detail"
import { usePositions } from "@/features/positions/use-positions"
import { combineQueries } from "@/shared/api/combine-queries"
import { formatAmount } from "@/shared/lib/money"
import { DataRegion } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

/** 포트폴리오 A KPI(v3 §9-1): 총자산·현금은 일별 잔고 기준일 최댓값 행(DEC-06), 포지션 수는 포지션 개수. 총 손익·투자금액은 API 대기(2026-11-15 결정) */
export function PortfolioSummaryRegion() {
  const balances = useDailyBalances()
  const detail = useAccountDetail()
  const positions = usePositions()
  const latest = useLatestBalance(balances.data)
  const combined = combineQueries([balances, detail, positions])
  const currency = detail.data?.baseCurrency ?? ""

  return (
    <DataRegion
      title="포트폴리오 요약"
      status={combined.status}
      emptyMessage="포트폴리오 정보가 없습니다"
      error={combined.error}
      staleSince={combined.staleSince}
      onRetry={combined.retry}
    >
      <div className="flex flex-col gap-4">
        <BalanceBasisLine latest={latest} />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiItem label="총자산" value={formatAmount(latest?.totalAssetValue, currency)} />
          <KpiItem label="현금" value={formatAmount(latest?.cashBalance, currency)} />
          <KpiItem label="포지션 수" value={positions.data?.length} />
        </div>
      </div>
    </DataRegion>
  )
}
