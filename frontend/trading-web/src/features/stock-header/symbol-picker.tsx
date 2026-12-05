import { useId, useState } from "react"

import type { SymbolChoice } from "@/shared/api/symbols"
import { Button } from "@/shared/ui/button"
import { RegionBody } from "@/shared/ui/data-region"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"

import { SymbolList } from "./symbol-list"
import { useSymbolList, type SymbolScope } from "./use-symbol-list"

const SCOPE_LABEL: Record<SymbolScope, string> = { kr: "국내", overseas: "해외" }

type ScopeTabsProps = { scope: SymbolScope; onChange: (scope: SymbolScope) => void }

function ScopeTabs({ scope, onChange }: ScopeTabsProps) {
  return (
    <div role="tablist" aria-label="시장 구분" className="flex gap-1">
      {(Object.keys(SCOPE_LABEL) as SymbolScope[]).map((key) => (
        <Button
          key={key}
          type="button"
          role="tab"
          size="sm"
          variant={key === scope ? "secondary" : "ghost"}
          aria-selected={key === scope}
          onClick={() => onChange(key)}
        >
          {SCOPE_LABEL[key]}
        </Button>
      ))}
    </div>
  )
}

type SymbolPickerProps = {
  /** 지금 정해진 주문 대상(선택 행 표시용) */
  selected: SymbolChoice | null
  onSelect: (choice: SymbolChoice) => void
}

/** 종목 조회(v2 §5-1): 국내·해외 탭 + 서버 목록 앞부분 + 검색칸으로 좁히기, 행을 눌러 고름. 직접 입력이 없어 없는 종목·틀린 시장 조합이 주문까지 가지 않음 */
export function SymbolPicker({ selected, onSelect }: SymbolPickerProps) {
  const headingId = useId()
  const searchId = useId()
  const [scope, setScope] = useState<SymbolScope>("kr")
  const [query, setQuery] = useState("")
  const list = useSymbolList(scope, query)

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-base font-medium">
        종목 조회
      </h2>
      <ScopeTabs scope={scope} onChange={setScope} />
      <div className="flex max-w-sm flex-col gap-1.5">
        <Label htmlFor={searchId}>종목 검색</Label>
        <Input
          id={searchId}
          value={query}
          placeholder="종목명 또는 코드로 좁히기"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div role="tabpanel" aria-label={`${SCOPE_LABEL[scope]} 종목`}>
        <RegionBody
          status={list.status}
          isEmpty={list.data?.length === 0}
          emptyMessage="검색 결과가 없습니다"
          error={list.error}
          onRetry={() => void list.refetch()}
        >
          {list.data !== undefined && (
            <SymbolList entries={list.data} scope={scope} selected={selected} onChoose={onSelect} />
          )}
        </RegionBody>
      </div>
    </section>
  )
}
