import type { OrderContent } from "./order-draft"
import { formatDecimal, formatWon } from "@/shared/lib/decimal"
import { ORDER_TYPE_LABEL, SIDE_LABEL } from "@/shared/lib/order-labels"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog"
import { KpiItem } from "@/shared/ui/kpi-item"

type OrderConfirmDialogProps = {
  /** 열려 있을 때만 주문 내용이 있음 */
  content: OrderContent | null
  /** 보내는 중: 닫기·재확인 비활성 */
  isSending: boolean
  onConfirm: () => void
  onClose: () => void
}

/** 확인 단계(v3 §6-4·§6-5): 요약 + 매도는 «잠길 수량», 금액 계산 없이 «체결 금액은 체결 후 확정됩니다» */
export function OrderConfirmDialog({ content, isSending, onConfirm, onClose }: OrderConfirmDialogProps) {
  return (
    <AlertDialog open={content !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        {content !== null && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>주문 내용 확인</AlertDialogTitle>
              <AlertDialogDescription>체결 금액은 체결 후 확정됩니다</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <KpiItem label="종목" value={content.ticker} />
              <KpiItem label="시장" value={content.marketType} />
              <KpiItem label="구분" value={SIDE_LABEL[content.orderSide]} />
              <KpiItem label="주문 유형" value={ORDER_TYPE_LABEL[content.orderType]} />
              <KpiItem label="주문 조건" value={content.orderCondition} />
              <KpiItem label="수량" value={formatDecimal(content.quantity)} />
              {content.limitPrice !== null && <KpiItem label="주문 가격" value={formatWon(content.limitPrice)} />}
              {content.orderSide === "SELL" && (
                <KpiItem label="잠길 수량" value={formatDecimal(content.quantity)} />
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSending}>돌아가기</AlertDialogCancel>
              <AlertDialogAction disabled={isSending} onClick={onConfirm}>
                {isSending ? "접수 중…" : "주문 접수"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
