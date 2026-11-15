import type { UseQueryResult } from "@tanstack/react-query"
import type { ReactNode } from "react"

import { WS_STATUS_BADGE, WS_STATUS_LABEL } from "@/features/connection-status/ws-status-view"
import type { IngestHealth, RoutingStatus } from "@/shared/api/collector-health"
import type { KisWsHealth, SubscriptionStatus, WsConnectionStatus } from "@/shared/api/connection-status"
import { formatElapsedMs, formatLocalDateTime } from "@/shared/lib/datetime"
import { Badge } from "@/shared/ui/badge"
import { RegionBody, staleSinceOf } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

import { disconnectedModes } from "./disconnected-modes"
import { HealthSection } from "./health-section"
import type { useCollectorHealth } from "./use-collector-health"

type Health = ReturnType<typeof useCollectorHealth>

/** 쿼리 하나 → 영역 틀이 받는 4상태 값(받아 둔 값이 있는 갱신 실패는 값 유지 + 오류 줄) */
const bodyOf = (query: UseQueryResult<unknown>, onRetry: () => void) => ({
  status: query.status,
  error: query.error,
  staleSince: staleSinceOf(query),
  onRetry,
})

function ModeLine({ mode, children }: { mode: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={mode} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="font-medium">{mode}</span>
      {children}
    </div>
  )
}

function StatusBadge({ status }: { status: WsConnectionStatus }) {
  return <Badge variant={WS_STATUS_BADGE[status]}>{WS_STATUS_LABEL[status]}</Badge>
}

function SlotSection({ query }: { query: UseQueryResult<SubscriptionStatus> }) {
  const data = query.data
  return (
    <HealthSection
      title="구독 슬롯"
      {...bodyOf(query, () => void query.refetch())}
      isEmpty={data?.modes.length === 0}
      emptyMessage="보고된 모드가 없습니다"
    >
      <p className="text-sm">{`슬롯 ${data?.totalWsSlotUsed}/${data?.totalWsSlotMax}`}</p>
      {data?.modes.map((item) => (
        <ModeLine key={item.mode} mode={item.mode}>
          <StatusBadge status={item.connectionStatus} />
        </ModeLine>
      ))}
    </HealthSection>
  )
}

function WebSocketSection({ query }: { query: UseQueryResult<KisWsHealth[]> }) {
  return (
    <HealthSection
      title="WebSocket 연결"
      {...bodyOf(query, () => void query.refetch())}
      isEmpty={query.data?.length === 0}
      emptyMessage="보고된 연결이 없습니다"
    >
      {query.data?.map((health) => (
        <ModeLine key={health.mode} mode={health.mode}>
          <StatusBadge status={health.status} />
          <span>{`마지막 연결 ${formatLocalDateTime(health.lastConnectedAt)}`}</span>
          <span>{`재연결 시도 ${health.reconnectAttempts}회`}</span>
        </ModeLine>
      ))}
    </HealthSection>
  )
}

const routingCounts = ({ sources }: RoutingStatus): string =>
  `수동 ${sources.manual.length} · 관심 ${sources.favorites.length} · 전략 우선 ${sources.strategyPriority.length}`

// 모드마다 따로 4상태(한 모드의 오류 응답이 다른 모드 줄을 가리지 않음)
function RoutingModeLine({ mode, query }: { mode: string; query: UseQueryResult<RoutingStatus> }) {
  return (
    <div role="group" aria-label={mode} className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{mode}</span>
      <RegionBody {...bodyOf(query, () => void query.refetch())} emptyMessage="">
        {query.data !== undefined && <span>{routingCounts(query.data)}</span>}
      </RegionBody>
    </div>
  )
}

function RoutingSection({ health }: { health: Health }) {
  const { status, modes, routing } = health
  return (
    <HealthSection
      title="라우팅"
      {...bodyOf(status, () => void status.refetch())}
      isEmpty={modes.length === 0 && status.status === "success"}
      emptyMessage="보고된 모드가 없습니다"
    >
      {modes.map((mode, index) => (
        <RoutingModeLine key={mode} mode={mode} query={routing[index]} />
      ))}
    </HealthSection>
  )
}

const lastReceivedText = (ingest: IngestHealth): string =>
  ingest.lastReceivedAtMs === null
    ? "수신 이력 없음"
    : `${formatLocalDateTime(new Date(ingest.lastReceivedAtMs).toISOString())} (${formatElapsedMs(ingest.lastReceivedAgeMs)})`

function IngestSection({ query }: { query: UseQueryResult<IngestHealth> }) {
  const ingest = query.data
  return (
    <HealthSection title="호가 수신" {...bodyOf(query, () => void query.refetch())} emptyMessage="">
      {ingest !== undefined && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiItem label="수신 건수" value={ingest.receivedCount} />
          <KpiItem label="파싱 실패 수" value={ingest.parseFailCount} />
          <KpiItem label="파싱 실패율" value={`${ingest.parseFailRatePct}%`} />
          <KpiItem label="마지막 수신" value={lastReceivedText(ingest)} />
        </div>
      )}
    </HealthSection>
  )
}

/** 카드 상단 오류 줄(v2 §13-13): 한 모드라도 끊겼으면 끊긴 모드 이름 */
function DisconnectedNotice({ modes }: { modes: readonly string[] }) {
  if (modes.length === 0) return null
  return (
    <p role="alert" className="text-sm font-medium text-destructive">
      {`KIS 소스 연결이 끊긴 모드: ${modes.join(", ")}`}
    </p>
  )
}

/** 수집 현황 B KIS 소스 카드(v3 §8-1): 구독 슬롯·WebSocket 연결·라우팅·호가 수신, 줄마다 따로 4상태, 끊긴 모드가 있으면 상단 오류 줄 */
export function KisSourceCard({ health }: { health: Health }) {
  return (
    <section aria-labelledby="kis-source-heading" className="flex flex-col gap-4">
      <h2 id="kis-source-heading" className="text-base font-medium">
        KIS 소스
      </h2>
      <DisconnectedNotice modes={disconnectedModes(health.status.data, health.wsHealth.data)} />
      <SlotSection query={health.status} />
      <WebSocketSection query={health.wsHealth} />
      <RoutingSection health={health} />
      <IngestSection query={health.ingest} />
    </section>
  )
}
