import { cn } from "cn"

import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN } from "@/shared/ui/table-layout"

import type { CatalogRow } from "./catalog-view"

const COLUMNS = [
  { label: "코드", align: "left" },
  { label: "이름", align: "left" },
  { label: "시장", align: "left" },
  { label: "구독 상태", align: "center" },
  { label: "작업", align: "center" },
] as const

type CatalogTableProps = {
  rows: readonly CatalogRow[]
  isPending: (code: string) => boolean
  onSubscribe: (row: CatalogRow) => void
}

type RowViewProps = { row: CatalogRow; isPending: boolean; onSubscribe: (row: CatalogRow) => void }

function CatalogRowView({ row, isPending, onSubscribe }: RowViewProps) {
  return (
    <TableRow>
      <TableCell className={cn(ALIGN_CLASS.left, STICKY_FIRST_COLUMN)}>{row.code}</TableCell>
      <TableCell className={ALIGN_CLASS.left}>{row.name ?? "-"}</TableCell>
      <TableCell className={ALIGN_CLASS.left}>{row.market ?? "-"}</TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <Badge variant={row.isSubscribed ? "secondary" : "outline"}>{row.isSubscribed ? "구독 중" : "미구독"}</Badge>
      </TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        {!row.isSubscribed && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            aria-label={`${row.code} 구독`}
            onClick={() => onSubscribe(row)}
          >
            구독
          </Button>
        )}
      </TableCell>
    </TableRow>
  )
}

/** 카탈로그 표(표시 전용): 구독 안 된 행에만 «구독», 요청 중인 종목은 그 버튼만 비활성 */
export function CatalogTable({ rows, isPending, onSubscribe }: CatalogTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {COLUMNS.map((column, index) => (
            <TableHead key={column.label} className={cn(ALIGN_CLASS[column.align], index === 0 && STICKY_FIRST_COLUMN)}>
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <CatalogRowView key={row.code} row={row} isPending={isPending(row.code)} onSubscribe={onSubscribe} />
        ))}
      </TableBody>
    </Table>
  )
}
