import { cn } from "cn"
import { ArrowDown, ArrowUp } from "lucide-react"

import type { Position, PriceSource } from "@/shared/api/positions"
import { decimalTone, formatDecimal, formatWon } from "@/shared/lib/decimal"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { formatWonSigned } from "@/shared/lib/money"
import { formatRateFraction } from "@/shared/lib/rate"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN, type ColumnAlign } from "@/shared/ui/table-layout"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"
import { ToneText } from "@/shared/ui/tone-text"

import type { PositionSort, SortKey } from "./positions-view"

// v3 §5-3: 잠금 수량 열 추가, 비중·당일손익 열과 합계 행은 §11 API 대기라 없음. 마지막 «작업» 열은 행 끝 «주문»(v2 §3-8). sortKey 가 없는 열은 정렬하지 않음
type Column = { label: string; align: ColumnAlign; sortKey?: SortKey }

const COLUMNS: readonly Column[] = [
  { label: "종목", align: "left", sortKey: "ticker" },
  { label: "시장", align: "center", sortKey: "marketType" },
  { label: "수량", align: "right", sortKey: "quantity" },
  { label: "잠금 수량", align: "right", sortKey: "lockedQuantity" },
  { label: "평균단가", align: "right", sortKey: "avgBuyPrice" },
  { label: "현재가", align: "right", sortKey: "currentPrice" },
  { label: "평가금액", align: "right", sortKey: "evaluationAmount" },
  { label: "미실현 손익", align: "right", sortKey: "unrealizedPnl" },
  { label: "수익률", align: "right", sortKey: "returnRate" },
  { label: "가격소스", align: "center" },
  { label: "작업", align: "center" },
]

const PRICE_SOURCE_LABEL: Record<PriceSource, string> = {
  REDIS_LIVE: "실시간",
  REDIS_STALE: "지연",
  MANUAL: "수동",
  UNKNOWN: "알 수 없음",
}

const SUB_LINE = "text-xs text-muted-foreground"

/** EDGE-06: 시세 출처를 모르면 «-», 오래된 시세는 마지막 값과 갱신 시각 */
function CurrentPriceCell({ position }: { position: Position }) {
  const price = position.priceSource === "UNKNOWN" ? null : position.currentPrice
  const showUpdatedAt = position.priceSource === "REDIS_STALE" && position.priceUpdatedAt !== null

  return (
    <TableCell className={ALIGN_CLASS.right}>
      <div>{formatWon(price)}</div>
      {showUpdatedAt && <div className={SUB_LINE}>{formatLocalDateTime(position.priceUpdatedAt)} 기준</div>}
    </TableCell>
  )
}

type RowActions = {
  names: ReadonlyMap<string, string>
  selectedKey: string | null
  onSelect: (key: string) => void
  onOrder: (position: Position) => void
}

export const positionKey = (position: Pick<Position, "ticker" | "marketType">) =>
  `${position.ticker}:${position.marketType}`

type TickerCellProps = { position: Position; name: string | undefined; isSelected: boolean; onSelect: () => void }

function TickerCell({ position, name, isSelected, onSelect }: TickerCellProps) {
  return (
    <TableCell className={cn(ALIGN_CLASS.left, STICKY_FIRST_COLUMN)}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={isSelected}
        className="h-auto flex-col items-start gap-0 px-1 py-0.5 text-left"
        onClick={onSelect}
      >
        {name !== undefined && <span className="font-medium">{name}</span>}
        {name !== undefined && " "}
        <span className={name === undefined ? undefined : SUB_LINE}>{position.ticker}</span>
      </Button>
    </TableCell>
  )
}

function PositionRow({ position, names, selectedKey, onSelect, onOrder }: RowActions & { position: Position }) {
  const key = positionKey(position)

  return (
    <TableRow data-state={key === selectedKey ? "selected" : undefined}>
      <TickerCell
        position={position}
        name={names.get(position.ticker)}
        isSelected={key === selectedKey}
        onSelect={() => onSelect(key)}
      />
      <TableCell className={ALIGN_CLASS.center}>{position.marketType}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>
        <div>{formatDecimal(position.quantity)}</div>
        <div className={SUB_LINE}>매도 가능 {formatDecimal(position.orderableQuantity)}</div>
      </TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatDecimal(position.lockedQuantity)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatWon(position.avgBuyPrice)}</TableCell>
      <CurrentPriceCell position={position} />
      <TableCell className={ALIGN_CLASS.right}>{formatWon(position.evaluationAmount)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>
        <ToneText tone={decimalTone(position.unrealizedPnl)}>{formatWonSigned(position.unrealizedPnl)}</ToneText>
      </TableCell>
      <TableCell className={ALIGN_CLASS.right}>
        <ToneText tone={decimalTone(position.returnRate)}>
          {formatRateFraction(position.returnRate, { signed: true })}
        </ToneText>
      </TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <Badge variant="outline">{PRICE_SOURCE_LABEL[position.priceSource]}</Badge>
      </TableCell>
      <TableCell className={ALIGN_CLASS.center}>
        <Button type="button" variant="outline" size="sm" aria-label={`${position.ticker} 주문`} onClick={() => onOrder(position)}>
          주문
        </Button>
      </TableCell>
    </TableRow>
  )
}

type HeadProps = { column: Column; index: number; sort: PositionSort; onSort: (key: SortKey) => void }

function SortableHead({ column, index, sort, onSort }: HeadProps) {
  const { label, align, sortKey } = column
  const isSorted = sortKey !== undefined && sort.key === sortKey
  const ariaSort = isSorted ? (sort.direction === "asc" ? "ascending" : "descending") : undefined
  const Arrow = sort.direction === "asc" ? ArrowUp : ArrowDown

  return (
    <TableHead aria-sort={ariaSort} className={cn(ALIGN_CLASS[align], index === 0 && STICKY_FIRST_COLUMN)}>
      {sortKey === undefined ? (
        label
      ) : (
        <Button type="button" variant="ghost" size="sm" className="-mx-2" onClick={() => onSort(sortKey)}>
          {label}
          {isSorted && <Arrow aria-hidden className="size-3" />}
        </Button>
      )}
    </TableHead>
  )
}

type PositionsTableProps = RowActions & {
  /** 필터·정렬이 끝난 행 */
  positions: readonly Position[]
  sort: PositionSort
  onSort: (key: SortKey) => void
}

/** 포지션 표(표시 전용), 값은 서버가 준 그대로. 정렬·필터는 호출하는 쪽이 끝낸 행을 받음 */
export function PositionsTable({ positions, sort, onSort, ...actions }: PositionsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {COLUMNS.map((column, index) => (
            <SortableHead key={column.label} column={column} index={index} sort={sort} onSort={onSort} />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {positions.map((position) => (
          <PositionRow key={positionKey(position)} position={position} {...actions} />
        ))}
      </TableBody>
    </Table>
  )
}
