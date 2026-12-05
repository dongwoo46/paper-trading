import { Fragment, type ReactNode } from "react"

import type { SelectableAccount } from "@/shared/api/accounts"
import { DataRegion } from "@/shared/ui/data-region"

import { useSelectedAccount } from "./selected-account-provider"

type SelectedAccountGateProps = {
  children: (account: SelectableAccount) => ReactNode
}

/** 선택 계좌가 정해진 뒤에만 본문을 그림: 목록 로딩·실패·«계좌 없음» 은 여기서 끝냄(계좌가 없을 때 계좌별 쿼리가 영구 pending 이 되는 문제 차단). 계좌가 바뀌면 본문 상태를 새로 시작 */
export function SelectedAccountGate({ children }: SelectedAccountGateProps) {
  const { status, error, selectedAccount, retry } = useSelectedAccount()

  if (selectedAccount !== null) {
    return <Fragment key={selectedAccount.id}>{children(selectedAccount)}</Fragment>
  }
  return (
    <DataRegion
      title="계좌"
      status={status}
      isEmpty
      emptyMessage="계좌 없음"
      error={error}
      onRetry={retry}
    >
      {null}
    </DataRegion>
  )
}
