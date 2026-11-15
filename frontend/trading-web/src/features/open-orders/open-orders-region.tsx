import { useState } from "react"

import type { SelectableAccount } from "@/shared/api/accounts"
import type { Order } from "@/shared/api/orders"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"

import { CancelOrderDialog } from "./cancel-order-dialog"
import { OpenOrdersTable } from "./open-orders-table"
import { useCancelOrder } from "./use-cancel-order"
import { useOpenOrders } from "./use-open-orders"

/** 미체결 주문 영역(v3 §6-6·§6-7): 5초 폴링 + 체결 SSE 갱신, 취소는 확인 단계를 거침 */
export function OpenOrdersRegion({ account }: { account: SelectableAccount }) {
  const query = useOpenOrders()
  const cancel = useCancelOrder(account.id)
  const [target, setTarget] = useState<Order | null>(null)

  const close = () => {
    setTarget(null)
    cancel.reset()
  }

  return (
    <>
      <DataRegion
        title="미체결 주문"
        status={query.status}
        isEmpty={query.data?.length === 0}
        emptyMessage="미체결 주문이 없습니다"
        error={query.error}
        staleSince={staleSinceOf(query)}
        onRetry={() => void query.refetch()}
        note="5초마다 자동 갱신"
        actions={query.data !== undefined && <span className="text-sm">미체결 {query.data.length}건</span>}
      >
        {query.data !== undefined && <OpenOrdersTable orders={query.data} onCancel={setTarget} />}
      </DataRegion>
      <CancelOrderDialog
        order={target}
        isPending={cancel.isPending}
        error={cancel.error}
        onConfirm={(order) => cancel.cancel(order.orderId, close)}
        onClose={close}
      />
    </>
  )
}
