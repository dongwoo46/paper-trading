import { useId } from "react"

import { useSelectedAccount } from "@/features/selected-account/selected-account-provider"
import { TRADING_MODE_LABEL } from "@/features/selected-account/trading-mode-label"
import { parseSafeInteger } from "@/shared/lib/safe-integer"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

function AccountListError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span>{message}</span>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  )
}

/** v3 §2-3 상단 바 계좌 선택: 계좌명 + 모드 항목, 선택 계좌의 모드 배지 */
export function AccountSelect() {
  const selectId = useId()
  const { status, isRefreshFailed, accounts, selectedAccount, selectAccount, retry } =
    useSelectedAccount()

  if (status === "error" && !isRefreshFailed) {
    return <AccountListError message="계좌 목록을 불러오지 못했습니다" onRetry={retry} />
  }
  if (status === "success" && accounts.length === 0) {
    return <span className="text-sm text-muted-foreground">계좌 없음</span>
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={selectId} className="sr-only">
        계좌
      </label>
      <NativeSelect
        id={selectId}
        size="sm"
        disabled={status === "pending"}
        value={selectedAccount === null ? "" : String(selectedAccount.id)}
        onChange={(event) => {
          const accountId = parseSafeInteger(event.target.value)
          if (accountId !== null) selectAccount(accountId)
        }}
      >
        {status === "pending" && <NativeSelectOption value="">불러오는 중</NativeSelectOption>}
        {accounts.map((account) => (
          <NativeSelectOption key={account.id} value={String(account.id)}>
            {`${account.accountName} · ${TRADING_MODE_LABEL[account.tradingMode]}`}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {selectedAccount !== null && (
        <Badge variant="outline">{TRADING_MODE_LABEL[selectedAccount.tradingMode]}</Badge>
      )}
      {isRefreshFailed && (
        <AccountListError message="계좌 목록을 갱신하지 못했습니다" onRetry={retry} />
      )}
    </div>
  )
}
