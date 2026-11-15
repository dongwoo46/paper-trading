/** 쿼리 결과 중 합치는 데 쓰는 부분, TanStack Query 결과가 그대로 들어맞음 */
export type CombinableQuery = {
  status: "pending" | "error" | "success"
  error: unknown
  data: unknown
  dataUpdatedAt: number
  refetch: () => unknown
}

export type CombinedQuery = {
  status: "pending" | "error" | "success"
  error: unknown
  /** 갱신이 실패했고 모든 쿼리에 받아 둔 데이터가 있을 때 실패한 쿼리들 중 가장 오래된 마지막 수신 시각(ms) */
  staleSince: number | undefined
  retry: () => void
}

/** 실패한 쿼리들 중 가장 오래된 갱신 시각, 둘 이상이 실패해도 실제보다 덜 낡아 보이지 않게(비교로 고름) */
const oldestUpdate = (failed: readonly CombinableQuery[]): number =>
  failed.reduce((oldest, query) => (query.dataUpdatedAt < oldest ? query.dataUpdatedAt : oldest), failed[0].dataUpdatedAt)

/** 요청이 둘 이상인 영역의 4상태: 실패가 받는 중보다 먼저, 다시 시도는 실패한 쿼리만 */
export function combineQueries(queries: readonly CombinableQuery[]): CombinedQuery {
  const failed = queries.filter((query) => query.status === "error")
  const hasEveryData = queries.every((query) => query.data !== undefined)
  const status =
    failed.length > 0 ? "error" : queries.some((query) => query.status === "pending") ? "pending" : "success"

  return {
    status,
    error: failed[0]?.error,
    staleSince: failed.length > 0 && hasEveryData ? oldestUpdate(failed) : undefined,
    retry: () => {
      for (const query of failed) void query.refetch()
    },
  }
}
