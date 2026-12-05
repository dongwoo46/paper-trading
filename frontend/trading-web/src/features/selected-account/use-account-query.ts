import { useQuery } from "@tanstack/react-query"

import { useSelectedAccount } from "./selected-account-provider"

const NO_ACCOUNT_KEY = ["no-selected-account"] as const

type AccountQueryOptions = {
  refetchInterval?: number
}

/** 선택 계좌 기준 조회: 키에 accountId 가 들어 있어 계좌 전환 중 옛 응답이 새 계좌 화면을 덮지 못함(EDGE-03), 계좌가 정해지기 전에는 요청하지 않음 */
export function useAccountQuery<T>(
  keyFor: (accountId: number) => readonly unknown[],
  fetchData: (accountId: number, signal: AbortSignal) => Promise<T>,
  options: AccountQueryOptions = {}
) {
  const { selectedAccountId } = useSelectedAccount()

  return useQuery({
    queryKey: selectedAccountId === null ? NO_ACCOUNT_KEY : keyFor(selectedAccountId),
    queryFn: ({ signal }) => {
      if (selectedAccountId === null) throw new Error("선택된 계좌가 없습니다")
      return fetchData(selectedAccountId, signal)
    },
    enabled: selectedAccountId !== null,
    refetchInterval: options.refetchInterval,
  })
}
