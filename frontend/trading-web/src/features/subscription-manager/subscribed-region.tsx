import type { UseQueryResult } from "@tanstack/react-query"
import { cn } from "cn"

import type { SourceRow } from "@/shared/api/subscription-sources"
import { Button } from "@/shared/ui/button"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN } from "@/shared/ui/table-layout"

const COLUMNS = [
  { label: "코드", align: "left" },
  { label: "이름", align: "left" },
  { label: "시장", align: "left" },
  { label: "작업", align: "center" },
] as const

type SubscribedRegionProps = {
  list: UseQueryResult<SourceRow[]>
  /** 구독 목록이 이름을 안 주는 소스(KIS)는 불러온 카탈로그에서 찾음 */
  catalogRows: readonly SourceRow[]
  isPending: (code: string) => boolean
  onUnsubscribe: (row: SourceRow) => void
}

type TableProps = Omit<SubscribedRegionProps, "list"> & { rows: readonly SourceRow[] }

function SubscribedTable({ rows, catalogRows, isPending, onUnsubscribe }: TableProps) {
  const known = new Map(catalogRows.map((row) => [row.code, row]))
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
          <TableRow key={row.code}>
            <TableCell className={cn(ALIGN_CLASS.left, STICKY_FIRST_COLUMN)}>{row.code}</TableCell>
            <TableCell className={ALIGN_CLASS.left}>{row.name ?? known.get(row.code)?.name ?? "-"}</TableCell>
            <TableCell className={ALIGN_CLASS.left}>{row.market ?? known.get(row.code)?.market ?? "-"}</TableCell>
            <TableCell className={ALIGN_CLASS.center}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending(row.code)}
                aria-label={`${row.code} 해지`}
                onClick={() => onUnsubscribe(row)}
              >
                해지
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** 구독 중 목록 영역(v3 §8-2 우): 행의 «해지» 는 확인 단계를 거침(호출하는 쪽) */
export function SubscribedRegion({ list, ...table }: SubscribedRegionProps) {
  return (
    <DataRegion
      title="구독 중 목록"
      status={list.status}
      isEmpty={list.data?.length === 0}
      emptyMessage="구독 중인 항목이 없습니다"
      error={list.error}
      staleSince={staleSinceOf(list)}
      onRetry={() => void list.refetch()}
    >
      <SubscribedTable rows={list.data ?? []} {...table} />
    </DataRegion>
  )
}
