import { useId } from "react"

import type { MarketType } from "@/shared/api/market-type"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import type { PositionFilter } from "./positions-view"

// v2 §3-7: 시장 선택 전체/KOSPI/KOSDAQ/NASDAQ
const MARKET_CHOICES: readonly MarketType[] = ["KOSPI", "KOSDAQ", "NASDAQ"]

type PositionsToolbarProps = {
  filter: PositionFilter
  onFilterChange: (filter: PositionFilter) => void
  isRefreshing: boolean
  onRefresh: () => void
}

/** 포지션 표 위 도구줄: 종목명·코드 검색, 시장 선택, 수동 새로고침(진행 중 표시) */
export function PositionsToolbar({ filter, onFilterChange, isRefreshing, onRefresh }: PositionsToolbarProps) {
  const searchId = useId()
  const marketId = useId()

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={searchId}>포지션 검색</Label>
        <Input
          id={searchId}
          value={filter.text}
          placeholder="종목명 또는 코드"
          autoComplete="off"
          onChange={(event) => onFilterChange({ ...filter, text: event.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={marketId}>시장</Label>
        <NativeSelect
          id={marketId}
          value={filter.market}
          onChange={(event) => onFilterChange({ ...filter, market: event.target.value as PositionFilter["market"] })}
        >
          <NativeSelectOption value="ALL">전체</NativeSelectOption>
          {MARKET_CHOICES.map((market) => (
            <NativeSelectOption key={market} value={market}>
              {market}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Button type="button" variant="outline" disabled={isRefreshing} onClick={onRefresh}>
        {isRefreshing ? "새로고침 중…" : "새로고침"}
      </Button>
    </div>
  )
}
