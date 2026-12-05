import { SYMBOL_LIST_LIMIT, type SymbolChoice, type SymbolEntry } from "@/shared/api/symbols"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"

import type { SymbolScope } from "./use-symbol-list"

type SymbolRowProps = {
  entry: SymbolEntry
  isSelected: boolean
  onChoose: (choice: SymbolChoice) => void
}

function SymbolRow({ entry, isSelected, onChoose }: SymbolRowProps) {
  const { ticker, name, marketLabel, marketType } = entry
  const choose = () => marketType !== null && onChoose({ ticker, name, marketType })

  return (
    <li>
      <Button
        type="button"
        variant={isSelected ? "secondary" : "ghost"}
        className="h-auto w-full justify-start gap-2 py-1.5"
        aria-pressed={isSelected}
        disabled={marketType === null}
        onClick={choose}
      >
        <span className="font-medium">{name}</span>{" "}
        <span className="text-muted-foreground tabular-nums">{ticker}</span>{" "}
        <Badge variant="secondary">{marketLabel}</Badge>
        {marketType === null && <span className="text-xs text-muted-foreground">선택 불가</span>}
      </Button>
    </li>
  )
}

type SymbolListProps = {
  entries: SymbolEntry[]
  scope: SymbolScope
  selected: Pick<SymbolChoice, "ticker" | "marketType"> | null
  onChoose: (choice: SymbolChoice) => void
}

// 해외 카탈로그는 거래소를 주지 않아 주문 시장을 정할 수 없음(symbols.ts)
const OVERSEAS_BLOCKED_NOTE = "해외 종목은 거래소(NASDAQ·NYSE)를 알 수 없어 지금은 선택할 수 없습니다"

/** 종목 행 목록(스크롤), 행을 눌러 고르며 직접 입력 없음 */
export function SymbolList({ entries, scope, selected, onChoose }: SymbolListProps) {
  const isSelected = (entry: SymbolEntry) =>
    selected !== null && selected.ticker === entry.ticker && selected.marketType === entry.marketType

  return (
    <div className="flex flex-col gap-2">
      {scope === "overseas" && <p className="text-sm text-muted-foreground">{OVERSEAS_BLOCKED_NOTE}</p>}
      <ul aria-label="종목 목록" className="max-h-72 overflow-y-auto rounded-lg border">
        {entries.map((entry) => (
          <SymbolRow key={`${entry.marketLabel}:${entry.ticker}`} entry={entry} isSelected={isSelected(entry)} onChoose={onChoose} />
        ))}
      </ul>
      {entries.length >= SYMBOL_LIST_LIMIT && (
        <p className="text-sm text-muted-foreground">
          서버 목록의 앞부분 {SYMBOL_LIST_LIMIT}건만 보입니다. 검색으로 좁혀 주세요
        </p>
      )}
    </div>
  )
}
