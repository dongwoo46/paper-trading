import { AccountCardsRegion } from "@/features/account-summary/account-cards-region"
import { AccountSummaryRegion } from "@/features/account-summary/account-summary-region"
import { AssetOverviewRegion } from "@/features/account-summary/asset-overview-region"
import { PositionsRegion } from "@/features/positions/positions-region"
import { ReconciliationRegion } from "@/features/reconciliation/reconciliation-region"
import { SelectedAccountGate } from "@/features/selected-account/selected-account-gate"

export const ACCOUNT_TITLE = "계좌·포지션"

/** v3 §5: 계좌 카드 · 계좌 요약 · 자산 현황 · 포지션 (원장 대사는 KIS 모의 계좌만) */
export function AccountPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{ACCOUNT_TITLE}</h1>
      <SelectedAccountGate>
        {(account) => (
          <>
            <AccountCardsRegion />
            <AccountSummaryRegion />
            <AssetOverviewRegion />
            <PositionsRegion />
            {account.tradingMode === "KIS_PAPER" && <ReconciliationRegion accountId={account.id} />}
          </>
        )}
      </SelectedAccountGate>
    </div>
  )
}
