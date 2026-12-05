import { useAccountQuery } from "@/features/selected-account/use-account-query"
import { fetchOrders, type OrderListFilter } from "@/shared/api/orders"
import { queryKeys } from "@/shared/api/query-keys"

/** 선택 계좌의 주문 이력, 필터 값이 키에 들어가 필터가 바뀌면 새 요청이고 옛 필터의 늦은 응답은 새 화면을 덮지 못함. 체결 SSE 수신 때 «orders» 키로 함께 무효화 */
export const useOrderHistory = (filter: OrderListFilter) =>
  useAccountQuery(
    (accountId) => queryKeys.orderHistory(accountId, filter),
    (accountId, signal) => fetchOrders(accountId, filter, signal)
  )
