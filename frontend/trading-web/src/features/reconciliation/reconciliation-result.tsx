import { cn } from "cn"

import { formatLocalDateTime } from "@/shared/lib/datetime"
import { formatDecimal, type DecimalString } from "@/shared/lib/decimal"
import { Badge } from "@/shared/ui/badge"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN, type ColumnAlign } from "@/shared/ui/table-layout"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"

import type { MismatchKind, ReconciliationRow } from "./reconciliation-rows"

const KIND_LABEL: Record<MismatchKind, string> = {
  localOnly: "로컬에만",
  brokerOnly: "브로커에만",
  quantityDiffers: "수량 다름",
}

// v3 §5-5: 구분(가운데) · 종목(왼쪽) · 로컬 수량·브로커 수량(오른쪽), 차이 열은 API 대기
const COLUMNS: readonly { label: string; align: ColumnAlign }[] = [
  { label: "구분", align: "center" },
  { label: "종목", align: "left" },
  { label: "로컬 수량", align: "right" },
  { label: "브로커 수량", align: "right" },
]

const quantityText = (quantity: DecimalString | null) => formatDecimal(quantity)

type ReconciliationResultProps = {
  asOf: string
  rows: readonly ReconciliationRow[]
}

/** 대사 결과(표시 전용): 조회 시각 + 결과 배지 + 불일치 표, 고치는 동작 없음(RULE-12) */
export function ReconciliationResult({ asOf, rows }: ReconciliationResultProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>조회 시각 {formatLocalDateTime(asOf)}</span>
        <Badge variant={rows.length === 0 ? "secondary" : "destructive"}>
          {rows.length === 0 ? "일치" : `불일치 ${rows.length}건`}
        </Badge>
      </div>
      {rows.length > 0 && (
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
            {rows.map((row) => (
              <TableRow key={`${row.kind}-${row.ticker}`}>
                <TableCell className={cn(ALIGN_CLASS.center, STICKY_FIRST_COLUMN)}>{KIND_LABEL[row.kind]}</TableCell>
                <TableCell className={ALIGN_CLASS.left}>{row.ticker}</TableCell>
                <TableCell className={ALIGN_CLASS.right}>{quantityText(row.localQuantity)}</TableCell>
                <TableCell className={ALIGN_CLASS.right}>{quantityText(row.brokerQuantity)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
