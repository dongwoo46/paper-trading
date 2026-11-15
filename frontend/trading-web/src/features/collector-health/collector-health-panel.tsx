import { formatLocalDateTime } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"

import { KisSourceCard } from "./kis-source-card"
import { COLLECTOR_POLL_MS, useCollectorHealth } from "./use-collector-health"

const POLL_SECONDS = (COLLECTOR_POLL_MS - (COLLECTOR_POLL_MS % 1000)) / 1000

/** 수집 현황 탭(v3 §8-1): A 갱신 줄(마지막 갱신 시각·«새로 고침») + B KIS 소스 카드, Upbit 카드·지연 시계열·Redis·PostgreSQL·버퍼·오류 로그는 API 대기(§11) */
export function CollectorHealthPanel() {
  const health = useCollectorHealth()
  const updated = health.updatedAt === null ? "-" : formatLocalDateTime(new Date(health.updatedAt).toISOString())

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span>{`마지막 갱신 ${updated}`}</span>
        <span className="text-muted-foreground">{`${POLL_SECONDS}초마다 자동 갱신`}</span>
        <Button type="button" variant="outline" size="sm" aria-busy={health.isRefreshing} onClick={health.refresh}>
          새로 고침
        </Button>
      </div>
      <KisSourceCard health={health} />
    </div>
  )
}
