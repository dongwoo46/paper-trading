/** TanStack Query 키 한 곳, 계좌별 키는 accountId 를 포함해 계좌 전환 중 옛 응답이 새 화면을 덮지 못하게 함(EDGE-03) */
export const queryKeys = {
  accounts: ["accounts"] as const,
  kisWsHealth: ["kis-ws-health"] as const,
  subscriptionStatus: ["subscription-status"] as const,
  orders: (accountId: number) => ["orders", accountId] as const,
  positions: (accountId: number) => ["positions", accountId] as const,
}

/** 체결 수신 때 무효화하는 계좌별 키의 공통 앞부분 */
export const EXECUTION_INVALIDATION_ROOTS = [["orders"], ["positions"]] as const

/** 셸이 스스로 쓰는 쿼리(계좌 목록·연결 상태 폴링)의 키 앞부분, «데이터 기준» 시각에서 뺌(T3) */
export const SHELL_QUERY_ROOTS: readonly unknown[] = [
  queryKeys.accounts[0],
  queryKeys.kisWsHealth[0],
  queryKeys.subscriptionStatus[0],
]
