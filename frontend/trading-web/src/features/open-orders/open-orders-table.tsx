import { cn } from "cn"

import type { Order } from "@/shared/api/orders"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { formatDecimal, formatWon } from "@/shared/lib/decimal"
import { ORDER_STATUS_LABEL, ORDER_TYPE_LABEL, SIDE_LABEL, SIDE_TONE_CLASS } from "@/shared/lib/order-labels"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN, type ColumnAlign } from "@/shared/ui/table-layout"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"

import { FillProgress } from "./fill-progress"

// v3 §6-6: 1단계는 «출처»·«전략명» 열을 숨기고(모두 수동) 정정 없이 «취소» 만
const COLUMNS: readonly { label: string; align: ColumnAlign }[] = [
  { label: "주문번호", align: "left" },
  { label: "종목", align: "left" },
  { label: "구분", align: "center" },
  { label: "유형/조건", align: "center" },
  { label: "수량", align: "right" },
  { label: "체결수량", align: "right" },
  { label: "지정가", align: "right" },
  { label: "상태", align: "center" },
  { label: "주문시각", align: "left" },
  { label: "작업", align: "center" },
]

type OpenOrdersTableProps = {
  orders: readonly Order[]
  onCancel: (order: Order) => void
}

function OrderRow({ order, onCancel }: { order: Order; onCancel: (order: Order) => void }) {
  return (
    <TableRow>
      <TableCell className={cn(ALIGN_CLASS.left, STICKY_FIRST_COLUMN)}>{order.orderId}</TableCell>
      <TableCell className={ALIGN_CLASS.left}>{order.ticker}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <span className={SIDE_TONE_CLASS[order.orderSide]}>{SIDE_LABEL[order.orderSide]}</span>
      </TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        {ORDER_TYPE_LABEL[order.orderType]} · {order.orderCondition}
      </TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatDecimal(order.quantity)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>
        <div>{formatDecimal(order.filledQuantity)}</div>
        {order.orderStatus === "PARTIAL" && (
          <FillProgress quantity={order.quantity} filledQuantity={order.filledQuantity} />
        )}
      </TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatWon(order.limitPrice)}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <Badge variant="outline">{ORDER_STATUS_LABEL[order.orderStatus]}</Badge>
      </TableCell>
      <TableCell className={ALIGN_CLASS.left}>{formatLocalDateTime(order.createdAt)}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={`주문 ${order.orderId} 취소`}
          onClick={() => onCancel(order)}
        >
          취소
        </Button>
      </TableCell>
    </TableRow>
  )
}

/** 미체결 표(표시 전용): 값은 서버가 준 그대로 */
export function OpenOrdersTable({ orders, onCancel }: OpenOrdersTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {COLUMNS.map(({ label, align }, index) => (
            <TableHead key={label} className={cn(ALIGN_CLASS[align], index === 0 && STICKY_FIRST_COLUMN)}>
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <OrderRow key={order.orderId} order={order} onCancel={onCancel} />
        ))}
      </TableBody>
    </Table>
  )
}
