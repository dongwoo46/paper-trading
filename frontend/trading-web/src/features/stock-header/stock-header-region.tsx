import type { OrderSelection } from "@/shared/api/orders"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { formatWon } from "@/shared/lib/decimal"
import { Badge } from "@/shared/ui/badge"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

import { useCurrentPrice } from "./use-current-price"

/** 종목 헤더(v3 §6-10): 현재가와 기준 시각만, 시세 없음은 오류가 아닌 빈 상태(EDGE-06). 종목·시장은 어느 상태에서도 보임 */
export function StockHeaderRegion({ selection }: { selection: OrderSelection }) {
  const query = useCurrentPrice(selection.ticker)

  return (
    <DataRegion
      title="종목 헤더"
      status={query.status}
      isEmpty={query.data === null}
      emptyMessage="현재가 없음"
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
      actions={
        <div className="flex items-center gap-2">
          <span className="font-medium">{selection.ticker}</span>
          <Badge variant="secondary">{selection.marketType}</Badge>
        </div>
      }
    >
      {query.data != null && (
        <div className="grid grid-cols-2 gap-4">
          <KpiItem label="현재가" value={formatWon(query.data.price)} />
          <KpiItem label="기준 시각" value={formatLocalDateTime(query.data.asOf)} />
        </div>
      )}
    </DataRegion>
  )
}
