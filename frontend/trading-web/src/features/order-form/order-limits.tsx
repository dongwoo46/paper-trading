import { useAccountDetail } from "@/features/account-summary/use-account-detail"
import { usePositions } from "@/features/positions/use-positions"
import type { OrderSelection, OrderSide } from "@/shared/api/orders"
import { formatDecimal } from "@/shared/lib/decimal"
import { formatAmount } from "@/shared/lib/money"
import { KpiItem } from "@/shared/ui/kpi-item"

const LOADING = "불러오는 중"
const FAILED = "불러오지 못했습니다"

type QueryState = { status: "pending" | "error" | "success" }

/** 조회 상태별 값 자리: 실패를 0·빈 값으로 숨기지 않음 */
function valueOf(query: QueryState, ready: () => string): string {
  if (query.status === "pending") return LOADING
  return query.status === "error" ? FAILED : ready()
}

type OrderLimitsProps = { selection: OrderSelection | null; side: OrderSide }

/** 주문 가능 한도(v2 §5-8): 가용 예수금, 매도일 때 선택 종목의 주문가능수량. 둘 다 서버 값 그대로이고 화면에서 계산하지 않음, 보유가 없으면 «-» */
export function OrderLimits({ selection, side }: OrderLimitsProps) {
  const detail = useAccountDetail()
  const positions = usePositions()
  const held = positions.data?.find(
    (position) => position.ticker === selection?.ticker && position.marketType === selection.marketType
  )

  return (
    <div className="grid grid-cols-2 gap-4">
      <KpiItem
        label="가용 예수금"
        value={valueOf(detail, () => formatAmount(detail.data?.availableDeposit, detail.data?.baseCurrency ?? ""))}
      />
      {side === "SELL" && (
        <KpiItem
          label="매도 주문가능수량"
          value={valueOf(positions, () => formatDecimal(held?.orderableQuantity))}
        />
      )}
    </div>
  )
}
