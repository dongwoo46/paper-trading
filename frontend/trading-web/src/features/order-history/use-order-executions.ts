import { useAccountQuery } from "@/features/selected-account/use-account-query"
import { fetchOrderExecutions } from "@/shared/api/orders"
import { queryKeys } from "@/shared/api/query-keys"

/** 주문 한 건의 체결 목록, 이 훅을 쓰는 행이 펼쳐질 때만 요청(DEC-07: 체결은 행 펼침에서만 봄) */
export const useOrderExecutions = (orderId: number) =>
  useAccountQuery(
    (accountId) => queryKeys.orderExecutions(accountId, orderId),
    (accountId, signal) => fetchOrderExecutions(accountId, orderId, signal)
  )
