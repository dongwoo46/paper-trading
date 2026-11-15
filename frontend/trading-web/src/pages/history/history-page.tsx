import { OrderHistoryView } from "@/features/order-history/order-history-view"
import { SelectedAccountGate } from "@/features/selected-account/selected-account-gate"

export const HISTORY_TITLE = "거래 내역"

/** v3 §7: 필터 · 주문 이력(행 펼침 연결 체결, CSV). 체결 이력·종목별 손익 탭·KPI·합계 행은 API 대기 */
export function HistoryPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{HISTORY_TITLE}</h1>
      <SelectedAccountGate>{() => <OrderHistoryView />}</SelectedAccountGate>
    </div>
  )
}
