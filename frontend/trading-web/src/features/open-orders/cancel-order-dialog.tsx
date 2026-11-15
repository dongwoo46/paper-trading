import type { Order } from "@/shared/api/orders"
import { formatDecimal } from "@/shared/lib/decimal"
import { SIDE_LABEL } from "@/shared/lib/order-labels"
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
import { ErrorNotice } from "@/shared/ui/error-notice"

type CancelOrderDialogProps = {
  /** 취소를 확인받는 주문, 없으면 닫힘 */
  order: Order | null
  isPending: boolean
  error: unknown
  onConfirm: (order: Order) => void
  onClose: () => void
}

/** 주문 취소 확인 단계(RULE-07): 취소만 둠, 정정은 §11 API 대기 */
export function CancelOrderDialog({ order, isPending, error, onConfirm, onClose }: CancelOrderDialogProps) {
  return (
    <AlertDialog open={order !== null} onOpenChange={(open) => !open && !isPending && onClose()}>
      <AlertDialogContent>
        {order !== null && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>주문 취소 확인</AlertDialogTitle>
              <AlertDialogDescription>
                주문 번호 {order.orderId} ({order.ticker} {SIDE_LABEL[order.orderSide]} {formatDecimal(order.quantity)})을
                취소합니다.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {error !== null && <ErrorNotice error={error} onRetry={() => onConfirm(order)} />}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>닫기</AlertDialogCancel>
              <AlertDialogAction disabled={isPending} onClick={() => onConfirm(order)}>
                {isPending ? "취소 중…" : "주문 취소하기"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
