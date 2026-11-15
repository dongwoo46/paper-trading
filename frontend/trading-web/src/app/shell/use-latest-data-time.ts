import { useQueryClient } from "@tanstack/react-query"
import { useSyncExternalStore } from "react"

import { SHELL_QUERY_ROOTS } from "@/shared/api/query-keys"

/** 화면 데이터 쿼리 중 가장 최근에 데이터를 받은 시각(ms), 없으면 null — 10초 상태 폴링이 «신선함» 을 끌어올리지 못하게 셸 자체 쿼리는 뺌 */
export function useLatestDataTime(): number | null {
  const cache = useQueryClient().getQueryCache()
  const latest = useSyncExternalStore(
    (notify) => cache.subscribe(notify),
    () =>
      cache
        .getAll()
        .filter((query) => !SHELL_QUERY_ROOTS.includes(query.queryKey[0]))
        .reduce((max, query) => (query.state.dataUpdatedAt > max ? query.state.dataUpdatedAt : max), 0)
  )
  return latest === 0 ? null : latest
}
