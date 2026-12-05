import { useMemo } from "react"

import type { Order } from "@/shared/api/orders"
import { downloadCsv } from "@/shared/lib/csv"
import { localDateString } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"

import { buildOrderHistoryCsv } from "./order-history-csv"
import { filterBySide, pageOf, type SideFilter } from "./order-history-filter"
import { OrderHistoryPagination } from "./order-history-pagination"
import { OrderHistoryTable } from "./order-history-table"

type QueryLike = {
  status: "pending" | "error" | "success"
  data: Order[] | undefined
  error: unknown
  dataUpdatedAt: number
  refetch: () => unknown
}

/** D 내려받기(v3 §7-7): 버튼 + «N건 내보내기», 범위는 지금 필터에 걸린 전체 행 */
function CsvDownload({ rows }: { rows: readonly Order[] | undefined }) {
  if (rows === undefined) return null
  return (
    <div className="flex items-center gap-2 text-sm">
      <span>{`${rows.length}건 내보내기`}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={rows.length === 0}
        onClick={() => downloadCsv(`orders-${localDateString(new Date())}.csv`, buildOrderHistoryCsv(rows))}
      >
        CSV 내려받기
      </Button>
    </div>
  )
}

type RegionProps = {
  query: QueryLike
  side: SideFilter
  /** 보려는 쪽 번호, 필터·구분이 바뀌면 호출하는 쪽이 1로 돌림 */
  requestedPage: number
  onPageChange: (page: number) => void
}

/** 주문 이력 영역(v3 §7 C-1): 구분 필터를 적용한 목록을 20건씩 보임 */
export function OrderHistoryRegion({ query, side, requestedPage, onPageChange }: RegionProps) {
  const rows = useMemo(
    () => (query.data === undefined ? undefined : filterBySide(query.data, side)),
    [query.data, side]
  )
  const page = pageOf(rows ?? [], requestedPage)

  return (
    <DataRegion
      title="주문 이력"
      status={query.status}
      isEmpty={rows?.length === 0}
      emptyMessage="조건에 맞는 내역이 없습니다"
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
      actions={<CsvDownload rows={rows} />}
    >
      {rows !== undefined && (
        <div className="flex flex-col gap-3">
          <OrderHistoryTable orders={page.items} />
          <OrderHistoryPagination page={page} onPageChange={onPageChange} />
        </div>
      )}
    </DataRegion>
  )
}
