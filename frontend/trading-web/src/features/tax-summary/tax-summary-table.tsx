import { cn } from "cn"

import type { TaxSummary, TaxSummaryStatus } from "@/shared/api/tax-summary"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { decimalTone } from "@/shared/lib/decimal"
import { formatAmount } from "@/shared/lib/money"
import { Badge } from "@/shared/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"
import { ALIGN_CLASS, type ColumnAlign } from "@/shared/ui/table-layout"
import { ToneText } from "@/shared/ui/tone-text"

/** 서버 상태 값(TaxSummaryStatus.kt)의 화면 문구 */
export const TAX_STATUS_LABEL: Record<TaxSummaryStatus, string> = { DRAFT: "초안", FINAL: "확정" }

// v3 §9-2: 열은 서버 응답 필드를 따름, 세금 계산은 KRW 만(서버가 다른 통화를 거부)
const COLUMNS: readonly { label: string; align: ColumnAlign }[] = [
  { label: "실현 손익 합계", align: "right" },
  { label: "과세 대상 손익", align: "right" },
  { label: "예상 세액", align: "right" },
  { label: "상태", align: "center" },
  { label: "계산 시각", align: "left" },
]

/** 세금 요약 표(표시 전용): 값은 서버가 준 그대로, 손익은 부호 병기 + tone */
export function TaxSummaryTable({ summary }: { summary: TaxSummary }) {
  return (
    <Table>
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
        <TableRow>
          <TableCell className={ALIGN_CLASS.right}>
            <ToneText tone={decimalTone(summary.totalRealizedPnl)}>
              {formatAmount(summary.totalRealizedPnl, "KRW", { signed: true })}
            </ToneText>
          </TableCell>
          <TableCell className={ALIGN_CLASS.right}>{formatAmount(summary.taxablePnl, "KRW")}</TableCell>
          <TableCell className={ALIGN_CLASS.right}>{formatAmount(summary.estimatedTax, "KRW")}</TableCell>
          <TableCell className={ALIGN_CLASS.center}>
            <Badge variant="outline">{TAX_STATUS_LABEL[summary.status]}</Badge>
          </TableCell>
          <TableCell className={ALIGN_CLASS.left}>{formatLocalDateTime(summary.computedAt)}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}
