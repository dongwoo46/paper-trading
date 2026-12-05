import { useQuery } from "@tanstack/react-query"
import { createContext, useContext, useMemo, useState, type ReactNode } from "react"

import { fetchSelectableAccounts, type SelectableAccount } from "@/shared/api/accounts"
import { queryKeys } from "@/shared/api/query-keys"

import { readStoredAccountId, writeStoredAccountId } from "./selected-account-storage"

export type SelectedAccountState = {
  status: "pending" | "error" | "success"
  error: unknown
  /** 목록은 있는데 다시 불러오기만 실패(status 는 error 로 바뀜), 선택은 계속 가능(T4) */
  isRefreshFailed: boolean
  accounts: SelectableAccount[]
  selectedAccountId: number | null
  selectedAccount: SelectableAccount | null
  selectAccount: (accountId: number) => void
  retry: () => void
}

const SelectedAccountContext = createContext<SelectedAccountState | null>(null)

const NO_ACCOUNTS: SelectableAccount[] = []

// 저장된 선택이 목록에 없으면(삭제·LIVE 제외) 첫 계좌, 목록이 비면 없음
function resolveSelected(
  accounts: SelectableAccount[],
  storedId: number | null
): SelectableAccount | null {
  return accounts.find((account) => account.id === storedId) ?? accounts[0] ?? null
}

/** D8 선택 계좌: 계좌 목록 쿼리 + context + localStorage */
export function SelectedAccountProvider({ children }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: ({ signal }) => fetchSelectableAccounts(signal),
  })
  const [storedId, setStoredId] = useState<number | null>(readStoredAccountId)
  const accounts = query.data ?? NO_ACCOUNTS
  const selectedAccount = resolveSelected(accounts, storedId)

  const value = useMemo<SelectedAccountState>(
    () => ({
      status: query.status,
      error: query.error,
      isRefreshFailed: query.isRefetchError,
      accounts,
      selectedAccountId: selectedAccount?.id ?? null,
      selectedAccount,
      selectAccount: (accountId) => {
        setStoredId(accountId)
        writeStoredAccountId(accountId)
      },
      retry: () => void query.refetch(),
    }),
    [query, accounts, selectedAccount]
  )

  return (
    <SelectedAccountContext.Provider value={value}>
      {children}
    </SelectedAccountContext.Provider>
  )
}

export function useSelectedAccount(): SelectedAccountState {
  const context = useContext(SelectedAccountContext)
  if (context === null) {
    throw new Error("useSelectedAccount must be used within a SelectedAccountProvider")
  }
  return context
}
