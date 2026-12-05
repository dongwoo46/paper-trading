import { useId } from "react"
import { cn } from "cn"

import type { Execution } from "@/shared/api/orders"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { formatDecimal, formatWon } from "@/shared/lib/decimal"
import { RegionBody, staleSinceOf } from "@/shared/ui/data-region"
import { ALIGN_CLASS, type ColumnAlign } from "@/shared/ui/table-layout"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"

import { useOrderExecutions } from "./use-order-executions"

// v2 §6-11: 체결번호·시각·수량·체결가
const COLUMNS: readonly { label: string; align: ColumnAlign }[] = [
  { label: "체결번호", align: "left" },
  { label: "체결시각", align: "left" },
  { label: "수량", align: "right" },
  { label: "체결가", align: "right" },
]

function ExecutionsTable({ orderId, executions }: { orderId: number; executions: readonly Execution[] }) {
  return (
    <Table aria-label={`주문 ${orderId} 체결 목록`}>
      <TableHeader>
        <TableRow>
          {COLUMNS.map(({ label, align }) => (
            <TableHead key={label} className={cn(ALIGN_CLASS[align])}>
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {executions.map((execution) => (
          <TableRow key={execution.executionId}>
            <TableCell className={ALIGN_CLASS.left}>{execution.executionId}</TableCell>
            <TableCell className={ALIGN_CLASS.left}>{formatLocalDateTime(execution.executedAt)}</TableCell>
            <TableCell className={ALIGN_CLASS.right}>{formatDecimal(execution.executedQuantity)}</TableCell>
            <TableCell className={ALIGN_CLASS.right}>{formatWon(execution.executedPrice)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** 펼친 주문 행의 연결 체결(4상태 본문), 마운트될 때 한 번 요청 */
export function OrderExecutions({ orderId }: { orderId: number }) {
  const headingId = useId()
  const query = useOrderExecutions(orderId)

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2 p-2">
      <h3 id={headingId} className="sr-only">
        {`주문 ${orderId} 체결`}
      </h3>
      <RegionBody
        status={query.status}
        isEmpty={query.data?.length === 0}
        emptyMessage="체결 없음"
        error={query.error}
        staleSince={staleSinceOf(query)}
        onRetry={() => void query.refetch()}
      >
        {query.data !== undefined && <ExecutionsTable orderId={orderId} executions={query.data} />}
      </RegionBody>
    </section>
  )
}
