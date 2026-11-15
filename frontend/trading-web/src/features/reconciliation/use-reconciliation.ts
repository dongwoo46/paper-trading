import { useQuery } from "@tanstack/react-query"
import { useState } from "react"

import { useExecutionCount } from "@/features/execution-stream/execution-stream-provider"
import { fetchKisBalance } from "@/shared/api/kis-balance"
import { queryKeys } from "@/shared/api/query-keys"

/** KIS 잔고 대사: 누를 때만 조회(RISK-08 호출 한도), 자동 갱신·재시도 없음. 결과는 보는 동안만 보관해 다른 계좌·옛 결과가 남지 않게 함 */
export function useReconciliation(accountId: number) {
  const executionCount = useExecutionCount()
  const query = useQuery({
    queryKey: queryKeys.kisBalance(accountId),
    queryFn: ({ signal }) => fetchKisBalance(accountId, signal),
    enabled: false,
    gcTime: 0,
    retry: false,
  })
  // 조회를 시작한 때 받은 체결 수, 이후 늘면 대사 중(또는 뒤) 체결이 있었다는 뜻(EDGE-08)
  const [baselineCount, setBaselineCount] = useState<number | null>(null)

  const run = () => {
    if (query.isFetching) return
    setBaselineCount(executionCount)
    void query.refetch()
  }

  return {
    query,
    run,
    hasExecutionSinceRun: baselineCount !== null && executionCount !== baselineCount,
  }
}
