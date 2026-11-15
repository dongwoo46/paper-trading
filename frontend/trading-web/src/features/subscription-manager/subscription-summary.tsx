import { useQuery } from "@tanstack/react-query"

import { WS_STATUS_BADGE, WS_STATUS_LABEL } from "@/features/connection-status/ws-status-view"
import { fetchSubscriptionStatus } from "@/shared/api/connection-status"
import { queryKeys } from "@/shared/api/query-keys"
import type { CatalogPage, SourceRow } from "@/shared/api/subscription-sources"
import { Badge } from "@/shared/ui/badge"
import { RegionBody, staleSinceOf } from "@/shared/ui/data-region"

type CountsProps = { list: SourceRow[] | undefined; catalog: CatalogPage | undefined }

/** 구독 수·카탈로그 수, 받은 값만 보임(없는 값을 0으로 채우지 않음) */
export function SubscriptionCounts({ list, catalog }: CountsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-sm">
      {list !== undefined && <span>{`구독 ${list.length}개`}</span>}
      {catalog !== undefined && <span>{`카탈로그 ${catalog.totalCatalogCount}개`}</span>}
    </div>
  )
}

/** KIS 연결 요약(v3 §8-2 상단): 그 모드의 연결 상태와 구독 슬롯 사용/최대, 다른 소스는 서버가 연결 상태를 주지 않아 없음 */
export function KisConnectionSummary({ mode }: { mode: string }) {
  const query = useQuery({
    queryKey: queryKeys.subscriptionStatus,
    queryFn: ({ signal }) => fetchSubscriptionStatus(signal),
  })
  const status = query.data
  const modeStatus = status?.modes.find((item) => item.mode === mode)

  return (
    <div role="group" aria-label="연결 요약" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <RegionBody
        status={query.status}
        isEmpty={status !== undefined && modeStatus === undefined}
        emptyMessage="이 모드의 연결 보고가 없습니다"
        error={query.error}
        staleSince={staleSinceOf(query)}
        onRetry={() => void query.refetch()}
      >
        {status !== undefined && modeStatus !== undefined && (
          <>
            <span className="font-medium">{modeStatus.mode}</span>
            <Badge variant={WS_STATUS_BADGE[modeStatus.connectionStatus]}>{WS_STATUS_LABEL[modeStatus.connectionStatus]}</Badge>
            <span>{`슬롯 ${status.totalWsSlotUsed}/${status.totalWsSlotMax}`}</span>
          </>
        )}
      </RegionBody>
    </div>
  )
}
