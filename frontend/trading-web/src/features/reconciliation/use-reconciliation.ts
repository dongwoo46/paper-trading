import { useQuery } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"

import { useExecutionCount } from "@/features/execution-stream/execution-stream-provider"
import { fetchKisBalance, type KisBalance } from "@/shared/api/kis-balance"
import { queryKeys } from "@/shared/api/query-keys"

/** 조회 결과와 «조회를 시작한 때 받은 체결 수» 를 한 값으로 캐시에 둠: 같은 키를 보는 어느 화면에서 조회해도 기준점이 결과와 함께 감(EDGE-08) */
type BalanceLookup = { balance: KisBalance; executionCountAtFetch: number }

/** KIS 잔고 조회: 누를 때만(RISK-08 호출 한도), 자동 갱신·재시도 없음. 결과는 보는 동안만 보관해 다른 계좌·옛 결과가 남지 않게 함. 브로커 연결 계좌와 원장 대사 E 가 같은 키로 요청·결과를 공유 */
export function useReconciliation(accountId: number) {
  const executionCount = useExecutionCount()
  // 조회를 시작한 화면의 현재 체결 수를 queryFn 이 읽도록 최신값을 ref 에 둠
  const latestCount = useRef(executionCount)
  useEffect(() => {
    latestCount.current = executionCount
  }, [executionCount])

  const query = useQuery({
    queryKey: queryKeys.kisBalance(accountId),
    queryFn: async ({ signal }): Promise<BalanceLookup> => {
      const executionCountAtFetch = latestCount.current
      return { balance: await fetchKisBalance(accountId, signal), executionCountAtFetch }
    },
    enabled: false,
    gcTime: 0,
    retry: false,
  })

  // 다시 조회를 누른 때의 결과 시각: 그 결과는 곧 새 결과로 바뀔 것이라 새 결과가 오기 전까지 체결 안내를 숨김(누르는 즉시 반영돼야 해서 쿼리의 비동기 알림이 아니라 여기서 정함)
  const [supersededAt, setSupersededAt] = useState<number | null>(null)

  const run = () => {
    if (query.isFetching) return
    setSupersededAt(query.dataUpdatedAt)
    void query.refetch()
  }

  return {
    query,
    balance: query.data?.balance,
    run,
    // 조회를 시작한 뒤 체결이 더 왔으면 그 결과는 옛 것일 수 있음
    hasExecutionSinceRun:
      query.data !== undefined &&
      query.dataUpdatedAt !== supersededAt &&
      executionCount !== query.data.executionCountAtFetch,
  }
}
