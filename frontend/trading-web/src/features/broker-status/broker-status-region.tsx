import { useQuery } from "@tanstack/react-query"

import { WS_STATUS_BADGE, WS_STATUS_LABEL } from "@/features/connection-status/ws-status-view"
import { fetchKisWsHealth, type KisWsHealth } from "@/shared/api/connection-status"
import { queryKeys } from "@/shared/api/query-keys"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { Badge } from "@/shared/ui/badge"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"

// 서버 모드 값은 소문자 paper·live(KisProperties), 이 카드는 KIS 모의 한 장
const PAPER_MODE = "paper"
const CHANNEL_NAME = "시세 WebSocket"
// v3 §3-7 B 에러 문구
const ERROR_MESSAGE = "연동 상태를 불러오지 못했습니다"

function ChannelLine({ health }: { health: KisWsHealth }) {
  return (
    <div role="group" aria-label={CHANNEL_NAME} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="font-medium">{CHANNEL_NAME}</span>
      <Badge variant={WS_STATUS_BADGE[health.status]}>{WS_STATUS_LABEL[health.status]}</Badge>
      <span>{`마지막 연결 ${formatLocalDateTime(health.lastConnectedAt)}`}</span>
      <span>{`재연결 시도 ${health.reconnectAttempts}회`}</span>
    </div>
  )
}

/** 브로커 연동 B 연동 카드(v3 §3-2): KIS 모의 1장, 1차 구현은 채널 줄의 시세 WebSocket 만(토큰·REST·토스는 API 대기) */
export function BrokerStatusRegion() {
  const query = useQuery({
    queryKey: queryKeys.kisWsHealth,
    queryFn: ({ signal }) => fetchKisWsHealth(signal),
  })
  const lines = (query.data ?? []).filter((health) => health.mode.toLowerCase() === PAPER_MODE)

  return (
    <DataRegion
      title="KIS 모의"
      status={query.status}
      isEmpty={query.status === "success" && lines.length === 0}
      emptyMessage="보고된 연결이 없습니다"
      error={query.error}
      errorMessage={ERROR_MESSAGE}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
    >
      <div className="flex flex-col gap-2">
        {lines.map((health) => (
          <ChannelLine key={health.mode} health={health} />
        ))}
      </div>
    </DataRegion>
  )
}
