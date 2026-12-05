import { fillProgressPercent, remainingQuantity } from "@/shared/lib/quantity"
import { formatDecimal, type DecimalString } from "@/shared/lib/decimal"
import { Progress } from "@/shared/ui/progress"

/** 부분 체결 진행 막대(정수 %) + «남은 수량 N», 수량 연산은 D6 의 두 함수만 */
export function FillProgress({ quantity, filledQuantity }: { quantity: DecimalString; filledQuantity: DecimalString }) {
  return (
    <div className="flex flex-col gap-1">
      <Progress value={fillProgressPercent(quantity, filledQuantity)} aria-label="체결 진행률" />
      <span className="text-xs text-muted-foreground">
        남은 수량 {formatDecimal(remainingQuantity(quantity, filledQuantity))}
      </span>
    </div>
  )
}
