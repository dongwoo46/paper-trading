import { useState } from "react"
import { useNavigate } from "react-router"

import type { Position } from "@/shared/api/positions"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"

import { PositionDetail } from "./position-detail"
import { PositionsTable, positionKey } from "./positions-table"
import { PositionsToolbar } from "./positions-toolbar"
import {
  DEFAULT_SORT,
  filterPositions,
  nextSort,
  sortPositions,
  type PositionFilter,
  type PositionSort,
  type SortKey,
} from "./positions-view"
import { usePositionNames } from "./use-position-names"
import { usePositions } from "./use-positions"

const NO_FILTER: PositionFilter = { text: "", market: "ALL" }

/** 정렬·필터·선택 상태와 그로 만든 표시 행 */
function usePositionsView(positions: readonly Position[] | undefined, names: ReadonlyMap<string, string>) {
  const [sort, setSort] = useState<PositionSort>(DEFAULT_SORT)
  const [filter, setFilter] = useState<PositionFilter>(NO_FILTER)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  return {
    sort,
    onSort: (key: SortKey) => setSort((current) => nextSort(current, key)),
    filter,
    setFilter,
    selectedKey,
    setSelectedKey,
    rows: sortPositions(filterPositions(positions ?? [], names, filter), sort),
    selected: positions?.find((position) => positionKey(position) === selectedKey),
  }
}

/** 포지션 영역(v3 §5-3, v2 §3-4~§3-10): 도구줄(검색·시장·새로고침) + 정렬되는 표 + 선택 행 상세, 행 끝 «주문» 은 그 종목을 정해 주문 화면으로 */
export function PositionsRegion() {
  const query = usePositions()
  const names = usePositionNames(query.data)
  const navigate = useNavigate()
  const view = usePositionsView(query.data, names)
  // 주문 화면은 이 종목을 미리 정한 채 열림(서버가 준 보유 종목·시장 조합이라 임의 입력이 아님)
  const order = ({ ticker, marketType }: Position) =>
    void navigate("/orders", { state: { symbol: { ticker, name: names.get(ticker) ?? "", marketType } } })

  return (
    <>
      <DataRegion
        title="포지션"
        status={query.status}
        isEmpty={query.data?.length === 0}
        emptyMessage="보유 포지션이 없습니다"
        error={query.error}
        staleSince={staleSinceOf(query)}
        onRetry={() => void query.refetch()}
        actions={
          <PositionsToolbar
            filter={view.filter}
            onFilterChange={view.setFilter}
            isRefreshing={query.isFetching}
            onRefresh={() => void query.refetch()}
          />
        }
      >
        {view.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">조건에 맞는 포지션이 없습니다</p>
        ) : (
          <PositionsTable
            positions={view.rows}
            names={names}
            sort={view.sort}
            onSort={view.onSort}
            selectedKey={view.selectedKey}
            onSelect={view.setSelectedKey}
            onOrder={order}
          />
        )}
      </DataRegion>
      {view.selected !== undefined && <PositionDetail position={view.selected} name={names.get(view.selected.ticker)} />}
    </>
  )
}
