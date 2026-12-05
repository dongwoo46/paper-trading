import { useId, type FormEvent } from "react"

import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import type { SubscribedFilter } from "./catalog-view"

const STATUS_OPTIONS: readonly { value: SubscribedFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "subscribed", label: "구독 중" },
  { value: "unsubscribed", label: "미구독" },
]

type SearchFormProps = { draft: string; onDraft: (text: string) => void; onSubmit: () => void }

/** 검색어는 «검색» 을 눌러야 서버에 나감(입력할 때마다 요청하지 않음), 이름·코드는 서버가 거름 */
export function SearchForm({ draft, onDraft, onSubmit }: SearchFormProps) {
  const inputId = useId()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={submit}>
      <label htmlFor={inputId} className="sr-only">
        카탈로그 검색
      </label>
      <Input
        id={inputId}
        className="w-48"
        placeholder="이름·코드"
        value={draft}
        onChange={(event) => onDraft(event.target.value)}
      />
      <Button type="submit" variant="outline" size="sm">
        검색
      </Button>
    </form>
  )
}

type FilterBarProps = {
  markets: readonly string[]
  /** 서버에 나가 있는 시장 조건(빈 문자열 = 전체) */
  market: string
  status: SubscribedFilter
  onMarket: (market: string) => void
  onStatus: (status: SubscribedFilter) => void
}

/** 시장(서버가 거름)·구독 상태(받은 목록에서 거름, 요청 없음) 필터 */
export function FilterBar({ markets, market, status, onMarket, onStatus }: FilterBarProps) {
  const marketId = useId()
  const statusId = useId()

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <label htmlFor={marketId}>시장</label>
      <NativeSelect id={marketId} size="sm" value={market} onChange={(event) => onMarket(event.target.value)}>
        <NativeSelectOption value="">전체</NativeSelectOption>
        {markets.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {option}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <label htmlFor={statusId}>구독 상태</label>
      <NativeSelect
        id={statusId}
        size="sm"
        value={status}
        onChange={(event) => onStatus(event.target.value as SubscribedFilter)}
      >
        {STATUS_OPTIONS.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}
