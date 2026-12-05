import { useAccountDetail } from "@/features/account-summary/use-account-detail"
import { BalanceBasisLine } from "@/features/daily-balance/balance-basis-line"
import { useDailyBalances, useLatestBalance } from "@/features/daily-balance/use-daily-balances"
import { useOpenOrders } from "@/features/open-orders/use-open-orders"
import { combineQueries } from "@/shared/api/combine-queries"
import { formatAmount } from "@/shared/lib/money"
import { DataRegion } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

/** 홈 B KPI(v3 §4): 총자산은 일별 잔고 기준일 값(DEC-06), 예수금은 계좌 서버 값, 미체결 주문 수는 PENDING·PARTIAL 응답 개수. 누적·오늘 손익·현금 비중·오늘 체결 건수는 API 대기 */
export function HomeKpiRegion() {
  const balances = useDailyBalances()
  const detail = useAccountDetail()
  const openOrders = useOpenOrders()
  const latest = useLatestBalance(balances.data)
  const combined = combineQueries([balances, detail, openOrders])
  const currency = detail.data?.baseCurrency ?? ""

  return (
    <DataRegion
      title="핵심 지표"
      status={combined.status}
      emptyMessage="표시할 지표가 없습니다"
      error={combined.error}
      staleSince={combined.staleSince}
      onRetry={combined.retry}
    >
      <div className="flex flex-col gap-4">
        <BalanceBasisLine latest={latest} />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiItem label="총자산" value={formatAmount(latest?.totalAssetValue, currency)} />
          <KpiItem label="예수금" value={formatAmount(detail.data?.deposit, currency)} />
          <KpiItem label="미체결 주문 수" value={openOrders.data?.length} />
        </div>
      </div>
    </DataRegion>
  )
}
