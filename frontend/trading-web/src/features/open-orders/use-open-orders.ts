import { useAccountQuery } from "@/features/selected-account/use-account-query"
import { fetchOpenOrders } from "@/shared/api/orders"
import { queryKeys } from "@/shared/api/query-keys"

// FLAG-07: 주문 5초 폴링 + 체결 SSE 무효화, SSE 가 끊겨도 폴링이 보정(EDGE-02)
const POLL_INTERVAL_MS = 5000

/** 선택 계좌의 미체결(PENDING·PARTIAL) 주문 */
export const useOpenOrders = () =>
  useAccountQuery(queryKeys.openOrders, fetchOpenOrders, { refetchInterval: POLL_INTERVAL_MS })
