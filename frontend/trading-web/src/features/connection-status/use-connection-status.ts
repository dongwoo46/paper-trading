import { useQuery, type UseQueryResult } from "@tanstack/react-query"

import {
  fetchKisWsHealth,
  fetchSubscriptionStatus,
  type WsConnectionStatus,
} from "@/shared/api/connection-status"
import { queryKeys } from "@/shared/api/query-keys"
import type { DotState } from "@/shared/ui/status-dot"

// FLAG-07 가정: 연결 상태 폴링 10초
const POLL_INTERVAL_MS = 10_000

// 연결 보고가 하나도 없으면 정상으로 단정하지 않고 주의
function dotFromStatuses(statuses: WsConnectionStatus[]): DotState {
  if (statuses.includes("DISCONNECTED")) return "error"
  if (statuses.length === 0) return "warn"
  if (statuses.includes("RECONNECTING")) return "warn"
  return "ok"
}

function dotFromQuery<T>(query: UseQueryResult<T>, onSuccess: (data: T) => DotState): DotState {
  if (query.status === "pending") return "checking"
  if (query.status === "error") return "error"
  return onSuccess(query.data)
}

/** 내비 상태 점: 브로커 연동 = KIS 시세 WebSocket 상태, 수집 현황 = 구독 상태 modes[].connectionStatus(T6) */
export function useConnectionStatus(): { broker: DotState; collector: DotState } {
  const wsHealth = useQuery({
    queryKey: queryKeys.kisWsHealth,
    queryFn: ({ signal }) => fetchKisWsHealth(signal),
    refetchInterval: POLL_INTERVAL_MS,
  })
  const subscription = useQuery({
    queryKey: queryKeys.subscriptionStatus,
    queryFn: ({ signal }) => fetchSubscriptionStatus(signal),
    refetchInterval: POLL_INTERVAL_MS,
  })

  return {
    broker: dotFromQuery(wsHealth, (health) => dotFromStatuses(health.map((item) => item.status))),
    collector: dotFromQuery(subscription, (status) =>
      dotFromStatuses(status.modes.map((mode) => mode.connectionStatus))
    ),
  }
}
