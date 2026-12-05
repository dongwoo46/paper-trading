import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRef } from "react"

import { useAccountQuery } from "@/features/selected-account/use-account-query"
import { queryKeys } from "@/shared/api/query-keys"
import { fetchTaxSummary, recalculateTaxSummary } from "@/shared/api/tax-summary"

/** 선택 계좌·연도의 세금 요약, 계산된 요약이 없으면 data 가 null. 키에 연도가 들어가 연도 전환 중 옛 응답이 새 연도를 덮지 못함 */
export const useTaxSummary = (taxYear: number) =>
  useAccountQuery(
    (accountId) => queryKeys.taxSummary(accountId, taxYear),
    (accountId, signal) => fetchTaxSummary(accountId, taxYear, signal)
  )

/** 재계산 진행 여부를 화면 수명과 무관하게 세려는 키(탭을 오가며 화면이 다시 만들어져도 진행 중인 재계산이 보임) */
const recalculationKey = (accountId: number) => ["tax-recalculation", accountId] as const

/** 세금 재계산(RULE-07 확인은 호출하는 쪽): 서버가 같은 연도 요약을 다시 만드는 동기 작업이라 멱등키 대상이 아님. 실행 중에는 다시 보내지 않고(탭을 오간 뒤에도), 성공하면 그 연도 요약을 다시 받음 */
export function useRecalculateTax(accountId: number) {
  const queryClient = useQueryClient()
  const isSending = useRef(false)
  const isRunning = useIsMutating({ mutationKey: recalculationKey(accountId) }) > 0
  const mutation = useMutation({
    mutationKey: recalculationKey(accountId),
    mutationFn: ({ taxYear, force }: { taxYear: number; force: boolean }) =>
      recalculateTaxSummary(accountId, taxYear, force),
    onSuccess: (_summary, { taxYear }) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.taxSummary(accountId, taxYear) }),
  })

  const recalculate = (taxYear: number, force: boolean) => {
    // 같은 tick 의 연타는 상태 갱신 전이라 버튼 비활성만으로는 못 막고, 다른 탭에서 돌아온 새 화면은 이 ref 를 모르므로 진행 중 수는 캐시에서 바로 읽음
    if (isSending.current || queryClient.isMutating({ mutationKey: recalculationKey(accountId) }) > 0) return
    isSending.current = true
    mutation.mutate({ taxYear, force }, { onSettled: () => void (isSending.current = false) })
  }

  return { recalculate, reset: mutation.reset, isPending: isRunning, error: mutation.error }
}
