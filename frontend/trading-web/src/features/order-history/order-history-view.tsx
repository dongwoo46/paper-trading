import { OrderHistoryFilterForm } from "./order-history-filter-form"
import { OrderHistoryRegion } from "./order-history-region"
import { useHistoryFilterState } from "./use-history-filter-state"

/** 거래 내역 본문(v3 §7): 필터 입력 → 적용된 필터로 주문 이력 요청 */
export function OrderHistoryView() {
  const state = useHistoryFilterState()

  return (
    <div className="flex flex-col gap-6">
      <OrderHistoryFilterForm
        draft={state.draft}
        side={state.side}
        error={state.error}
        onDraftChange={state.setDraft}
        onSideChange={state.changeSide}
        onSubmit={state.submit}
        onReset={state.reset}
      />
      <OrderHistoryRegion
        query={state.query}
        side={state.side}
        requestedPage={state.page}
        onPageChange={state.setPage}
      />
    </div>
  )
}
