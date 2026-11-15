import type { UseQueryResult } from "@tanstack/react-query"
import { useId, useState } from "react"

import { combineQueries, type CombinedQuery } from "@/shared/api/combine-queries"
import { CATALOG_LIMIT, type CatalogPage, type CatalogSearch, type SourceRow } from "@/shared/api/subscription-sources"
import { Button } from "@/shared/ui/button"
import { RegionBody } from "@/shared/ui/data-region"

import { FilterBar, SearchForm } from "./catalog-controls"
import { CatalogTable } from "./catalog-table"
import {
  filterRows,
  marketOptions,
  PAGE_SIZE,
  visibleRows,
  withSubscribedState,
  type CatalogRow,
  type SubscribedFilter,
} from "./catalog-view"

const NO_ROWS: readonly SourceRow[] = []
const TRUNCATED_NOTICE = `카탈로그가 ${CATALOG_LIMIT}건을 넘어 일부만 보입니다. 검색으로 좁혀 주세요.`

type CatalogRegionProps = {
  catalog: UseQueryResult<CatalogPage>
  /** 시장 선택지를 뽑는 «시장 필터 없는» 결과 */
  allMarkets: UseQueryResult<CatalogPage>
  /** KIS 카탈로그가 구독 여부를 주지 않아 구독 중 목록에서 정함 */
  list: UseQueryResult<SourceRow[]>
  /** 서버에 나가 있는 검색 조건, 시장 선택 칸이 이 값을 그대로 보임 */
  search: CatalogSearch
  onSearch: (query: string) => void
  onMarket: (market: string) => void
  isPending: (code: string) => boolean
  onSubscribe: (row: CatalogRow) => void
}

function MoreFooter({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span>{`${shown}건 표시 / 전체 ${total}건`}</span>
      {shown < total && (
        <Button type="button" variant="outline" size="sm" onClick={onMore}>
          더보기
        </Button>
      )}
    </div>
  )
}

function useCatalogView(props: Pick<CatalogRegionProps, "catalog" | "list">) {
  const [status, setStatus] = useState<SubscribedFilter>("all")
  const [limit, setLimit] = useState(PAGE_SIZE)
  const items = props.catalog.data?.items ?? NO_ROWS
  const subscribedCodes = new Set((props.list.data ?? NO_ROWS).map((row) => row.code))
  const rows = filterRows(withSubscribedState(items, subscribedCodes), status)
  return {
    status,
    rows,
    visible: visibleRows(rows, limit),
    changeStatus: (next: SubscribedFilter) => {
      setStatus(next)
      setLimit(PAGE_SIZE)
    },
    showMore: () => setLimit((current) => current + PAGE_SIZE),
    /** 서버 조건(검색어·시장)을 바꾸면 보이는 개수를 처음 20건으로 되돌림 */
    applyFromStart: (apply: (value: string) => void, value: string) => {
      setLimit(PAGE_SIZE)
      apply(value)
    },
  }
}

/** 카탈로그 영역(v3 §8-2 좌): 검색어·시장은 서버가 500건으로 자르기 전에 거르고, 구독 상태 필터는 받은 목록에서, 20건씩 더보기, 구독은 «구독» 버튼 */
export function CatalogRegion(props: CatalogRegionProps) {
  const headingId = useId()
  const [draft, setDraft] = useState("")
  const view = useCatalogView(props)
  const combined = combineQueries([props.catalog, props.list])
  const isTruncated = (props.catalog.data?.items.length ?? 0) >= CATALOG_LIMIT

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-base font-medium">
        카탈로그
      </h2>
      <SearchForm draft={draft} onDraft={setDraft} onSubmit={() => view.applyFromStart(props.onSearch, draft)} />
      <FilterBar
        markets={marketOptions(props.allMarkets.data?.items ?? NO_ROWS, props.search.market)}
        market={props.search.market}
        status={view.status}
        onMarket={(market) => view.applyFromStart(props.onMarket, market)}
        onStatus={view.changeStatus}
      />
      {isTruncated && <p className="text-sm text-muted-foreground">{TRUNCATED_NOTICE}</p>}
      <CatalogBody
        combined={combined}
        isEmpty={combined.status === "success" && props.catalog.data?.items.length === 0}
        view={view}
        isPending={props.isPending}
        onSubscribe={props.onSubscribe}
      />
    </section>
  )
}

type CatalogBodyProps = {
  combined: CombinedQuery
  isEmpty: boolean
  view: ReturnType<typeof useCatalogView>
  isPending: (code: string) => boolean
  onSubscribe: (row: CatalogRow) => void
}

/** 표 + 더보기, 4상태(로딩·빈·에러·정상) */
function CatalogBody({ combined, isEmpty, view, isPending, onSubscribe }: CatalogBodyProps) {
  return (
    <RegionBody
      status={combined.status}
      isEmpty={isEmpty}
      emptyMessage="카탈로그가 비어 있습니다"
      error={combined.error}
      staleSince={combined.staleSince}
      onRetry={combined.retry}
    >
      {view.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">조건에 맞는 항목이 없습니다</p>
      ) : (
        <>
          <CatalogTable rows={view.visible} isPending={isPending} onSubscribe={onSubscribe} />
          <MoreFooter shown={view.visible.length} total={view.rows.length} onMore={view.showMore} />
        </>
      )}
    </RegionBody>
  )
}
