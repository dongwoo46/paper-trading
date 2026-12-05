import { useState } from "react"
import { useLocation } from "react-router"

import { OrderForm } from "@/features/order-form/order-form"
import { OpenOrdersRegion } from "@/features/open-orders/open-orders-region"
import { SelectedAccountGate } from "@/features/selected-account/selected-account-gate"
import { StockHeaderRegion } from "@/features/stock-header/stock-header-region"
import { readPreselectedSymbol } from "@/features/stock-header/preselected-symbol"
import { SymbolPicker } from "@/features/stock-header/symbol-picker"
import type { SymbolChoice } from "@/shared/api/symbols"

// devkit:test-exempt 영역 조각·훅·shadcn 생성물 40개는 짝 시험 대신 order-page·account-page·order-form·open-orders·positions·reconciliation·symbol-picker·account-cards 화면 시험이 그려 동작을 덮음(step-4 §6, 사용자 승인 2026-11-15)
export const ORDER_TITLE = "주문"

/** v3 §6: 종목 조회 · 종목 헤더 · 주문 폼 · 미체결 주문 (호가·체결 틱·리스크 경고는 API 대기) */
export function OrderPage() {
  const location = useLocation()
  // 포지션 행 «주문» 으로 들어오면 그 종목이 미리 정해져 있음
  const [selection, setSelection] = useState<SymbolChoice | null>(() => readPreselectedSymbol(location.state))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{ORDER_TITLE}</h1>
      <SelectedAccountGate>
        {(account) => (
          <>
            <SymbolPicker selected={selection} onSelect={setSelection} />
            {selection !== null && <StockHeaderRegion selection={selection} />}
            <OrderForm account={account} selection={selection} />
            <OpenOrdersRegion account={account} />
          </>
        )}
      </SelectedAccountGate>
    </div>
  )
}
