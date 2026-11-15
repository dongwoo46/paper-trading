import { TRADING_MODE_LABEL } from "@/features/selected-account/trading-mode-label"
import type { AccountDetail } from "@/shared/api/account-detail"
import { maskAccountNumber } from "@/shared/lib/mask"
import { formatAmount } from "@/shared/lib/money"
import { Badge } from "@/shared/ui/badge"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

import { MODE_DESCRIPTION } from "./mode-description"
import { useAccountDetail } from "./use-account-detail"

function AccountSummaryContent({ account }: { account: AccountDetail }) {
  const { baseCurrency: currency } = account

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{account.accountName}</span>
        <Badge variant="secondary">{TRADING_MODE_LABEL[account.tradingMode]}</Badge>
        <Badge variant={account.isActive ? "outline" : "destructive"}>
          {account.isActive ? "활성" : "비활성"}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">{MODE_DESCRIPTION[account.tradingMode]}</p>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiItem label="계좌번호" value={maskAccountNumber(account.externalAccountId)} />
        <KpiItem label="예수금" value={formatAmount(account.deposit, currency)} />
        <KpiItem label="홀드 금액" value={formatAmount(account.lockedDeposit, currency)} />
        <KpiItem
          label="가용 예수금"
          value={formatAmount(account.availableDeposit, currency)}
          note="가용 예수금 = 예수금 − 홀드 금액"
        />
      </div>
    </div>
  )
}

/** 계좌 요약 영역(v3 §5-1·§5-2): 계좌 카드 + 예수금·홀드 금액·가용 예수금(서버 값, 화면에서 빼기 계산 없음) */
export function AccountSummaryRegion() {
  const query = useAccountDetail()

  return (
    <DataRegion
      title="계좌 요약"
      status={query.status}
      emptyMessage="계좌 정보가 없습니다"
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
    >
      {query.data !== undefined && <AccountSummaryContent account={query.data} />}
    </DataRegion>
  )
}
