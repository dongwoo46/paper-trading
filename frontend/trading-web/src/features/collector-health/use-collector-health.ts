import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query"

import { fetchIngestHealth, fetchRoutingStatus } from "@/shared/api/collector-health"
import { fetchKisWsHealth, fetchSubscriptionStatus } from "@/shared/api/connection-status"
import { queryKeys } from "@/shared/api/query-keys"

/** 수집 현황 갱신 주기(v3 §8-1, 수동 «새로 고침» 과 함께) */
export const COLLECTOR_POLL_MS = 30_000

/** 라우팅 상태는 모드마다 한 건 */
function useRoutingQueries(modes: readonly string[]) {
  return useQueries({
    queries: modes.map((mode) => ({
      queryKey: queryKeys.routingStatus(mode),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchRoutingStatus(mode, signal),
      refetchInterval: COLLECTOR_POLL_MS,
    })),
  })
}

/** 받아 둔 값 중 가장 최근 시각(ms), 하나도 없으면 null */
const latestUpdate = (queries: readonly UseQueryResult<unknown>[]): number | null => {
  const times = queries.flatMap((query) => (query.data === undefined ? [] : [query.dataUpdatedAt]))
  return times.length === 0 ? null : times.reduce((latest, time) => (time > latest ? time : latest))
}

/**
 * KIS 소스 카드의 요청 묶음: 구독 상태·WebSocket 연결(내비 점과 같은 키라 요청 공유)·호가 수신 상태, 라우팅은 구독 상태가 알려 준 모드마다 한 건.
 * 줄마다 따로 4상태를 가져야 해서(ingest-health 실패는 그 줄만 에러, RISK-11) 쿼리를 합치지 않고 그대로 돌려줌
 */
export function useCollectorHealth() {
  const status = useQuery({
    queryKey: queryKeys.subscriptionStatus,
    queryFn: ({ signal }) => fetchSubscriptionStatus(signal),
    refetchInterval: COLLECTOR_POLL_MS,
  })
  const wsHealth = useQuery({
    queryKey: queryKeys.kisWsHealth,
    queryFn: ({ signal }) => fetchKisWsHealth(signal),
    refetchInterval: COLLECTOR_POLL_MS,
  })
  const ingest = useQuery({
    queryKey: queryKeys.ingestHealth,
    queryFn: ({ signal }) => fetchIngestHealth(signal),
    refetchInterval: COLLECTOR_POLL_MS,
  })
  const modes = (status.data?.modes ?? []).map((item) => item.mode)
  const routing = useRoutingQueries(modes)
  const all: UseQueryResult<unknown>[] = [status, wsHealth, ingest, ...routing]

  return {
    status,
    wsHealth,
    ingest,
    modes,
    routing,
    updatedAt: latestUpdate(all),
    isRefreshing: all.some((query) => query.isFetching),
    refresh: () => {
      for (const query of all) void query.refetch()
    },
  }
}
