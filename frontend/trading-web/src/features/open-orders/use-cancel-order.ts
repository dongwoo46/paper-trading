import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRef } from "react"

import { cancelOrder } from "@/shared/api/orders"
import { accountLedgerKeys } from "@/shared/api/query-keys"

/** 주문 취소(RULE-07 확인은 호출하는 쪽): 실행 중에는 다시 보내지 않고, 성공하면 이 계좌의 주문·포지션(잠금 수량)·예수금(홀드)을 다시 받음 */
export function useCancelOrder(accountId: number) {
  const queryClient = useQueryClient()
  const isSending = useRef(false)
  const mutation = useMutation({
    mutationFn: (orderId: number) => cancelOrder(accountId, orderId),
    onSuccess: () => {
      for (const queryKey of accountLedgerKeys(accountId)) {
        void queryClient.invalidateQueries({ queryKey })
      }
    },
  })

  const cancel = (orderId: number, onSuccess: () => void) => {
    // 같은 tick 의 연타는 상태 갱신 전이라 버튼 비활성만으로는 못 막음
    if (isSending.current) return
    isSending.current = true
    mutation.mutate(orderId, { onSuccess, onSettled: () => void (isSending.current = false) })
  }

  return { cancel, reset: mutation.reset, isPending: mutation.isPending, error: mutation.error }
}
