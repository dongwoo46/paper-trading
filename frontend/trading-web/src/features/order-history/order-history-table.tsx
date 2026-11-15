import { Fragment, useState } from "react"
import { cn } from "cn"

import type { Order } from "@/shared/api/orders"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { formatDecimal, formatWon } from "@/shared/lib/decimal"
import { ORDER_STATUS_LABEL, ORDER_TYPE_LABEL, SIDE_LABEL, SIDE_TONE_CLASS } from "@/shared/lib/order-labels"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN } from "@/shared/ui/table-layout"

import { OrderExecutions } from "./order-executions"
import { ORDER_HISTORY_COLUMNS } from "./order-history-csv"

type OrderRowProps = {
  order: Order
  isExpanded: boolean
  onToggle: (orderId: number) => void
}

function OrderRow({ order, isExpanded, onToggle }: OrderRowProps) {
  return (
    <TableRow>
      <TableCell className={cn(ALIGN_CLASS.left, STICKY_FIRST_COLUMN)}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={isExpanded}
          aria-label={`주문 ${order.orderId} 체결 보기`}
          onClick={() => onToggle(order.orderId)}
        >
          {order.orderId}
        </Button>
      </TableCell>
      <TableCell className={ALIGN_CLASS.left}>{formatLocalDateTime(order.createdAt)}</TableCell>
      <TableCell className={ALIGN_CLASS.left}>{order.ticker}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <span className={SIDE_TONE_CLASS[order.orderSide]}>{SIDE_LABEL[order.orderSide]}</span>
      </TableCell>
      <TableCell className={ALIGN_CLASS.center}>{ORDER_TYPE_LABEL[order.orderType]}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>{order.orderCondition}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatDecimal(order.quantity)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatDecimal(order.filledQuantity)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatWon(order.limitPrice)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatWon(order.avgFilledPrice)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatWon(order.fee)}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <Badge variant="outline">{ORDER_STATUS_LABEL[order.orderStatus]}</Badge>
      </TableCell>
    </TableRow>
  )
}

/** 주문 이력 표(표시 전용, 값은 서버가 준 그대로): 행의 주문번호 버튼으로 연결 체결을 펼침 */
export function OrderHistoryTable({ orders }: { orders: readonly Order[] }) {
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())

  const toggle = (orderId: number) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (!next.delete(orderId)) next.add(orderId)
      return next
    })

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {ORDER_HISTORY_COLUMNS.map(({ header, align }, index) => (
            <TableHead key={header} className={cn(ALIGN_CLASS[align], index === 0 && STICKY_FIRST_COLUMN)}>
              {header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <Fragment key={order.orderId}>
            <OrderRow order={order} isExpanded={expanded.has(order.orderId)} onToggle={toggle} />
            {expanded.has(order.orderId) && (
              <TableRow>
                <TableCell colSpan={ORDER_HISTORY_COLUMNS.length}>
                  <OrderExecutions orderId={order.orderId} />
                </TableCell>
              </TableRow>
            )}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  )
}
