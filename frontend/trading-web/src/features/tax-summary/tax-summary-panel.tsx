import { useId, useState } from "react"

import type { SelectableAccount } from "@/shared/api/accounts"
import type { TaxSummary } from "@/shared/api/tax-summary"
import { parseSafeInteger } from "@/shared/lib/safe-integer"
import { Button } from "@/shared/ui/button"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"
import { ErrorNotice } from "@/shared/ui/error-notice"
import { Label } from "@/shared/ui/label"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import { RecalculateDialog } from "./recalculate-dialog"
import { TaxSummaryTable } from "./tax-summary-table"
import { useRecalculateTax, useTaxSummary } from "./use-tax-summary"
import type { TaxYearSelection } from "./use-tax-year-selection"

const TITLE = "세금 요약"

type ControlsProps = {
  years: readonly number[]
  taxYear: number
  isPending: boolean
  onYearChange: (taxYear: number) => void
  onRecalculate: () => void
}

/** 영역 제목 옆 작업: 연도 선택(실행 중에는 잠금)과 «세금 재계산» */
function Controls({ years, taxYear, isPending, onYearChange, onRecalculate }: ControlsProps) {
  const selectId = useId()

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={selectId}>연도</Label>
      <NativeSelect
        id={selectId}
        size="sm"
        disabled={isPending}
        value={String(taxYear)}
        onChange={(event) => {
          const next = parseSafeInteger(event.target.value)
          if (next !== null) onYearChange(next)
        }}
      >
        {years.map((year) => (
          <NativeSelectOption key={year} value={String(year)}>
            {year}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={onRecalculate}>
        {isPending ? "재계산 중…" : "세금 재계산"}
      </Button>
    </div>
  )
}

function LocalOnlyNotice() {
  return (
    <DataRegion
      title={TITLE}
      status="success"
      isEmpty
      emptyMessage="세금 요약은 LOCAL 계좌에서만 제공합니다"
      onRetry={() => undefined}
    >
      {null}
    </DataRegion>
  )
}

type SummaryRegionProps = ControlsProps & { query: ReturnType<typeof useTaxSummary> }

/** 요약 표 영역: 선택한 연도의 요약 한 건(없으면 빈 상태) */
function SummaryRegion({ query, ...controls }: SummaryRegionProps) {
  return (
    <DataRegion
      title={TITLE}
      status={query.status}
      isEmpty={query.data === null}
      emptyMessage="아직 계산된 세금 요약이 없습니다"
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
      actions={<Controls {...controls} />}
    >
      {query.data != null && <TaxSummaryTable summary={query.data} />}
    </DataRegion>
  )
}

type ContentProps = { accountId: number; selection: TaxYearSelection }

function TaxSummaryContent({ accountId, selection }: ContentProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const query = useTaxSummary(selection.taxYear)
  const recalc = useRecalculateTax(accountId)

  const confirm = () => {
    setIsConfirming(false)
    recalc.recalculate(selection.taxYear, selection.isUnclosed)
  }
  const changeYear = (next: number) => {
    recalc.reset()
    selection.select(next)
  }

  return (
    <div className="flex flex-col gap-4">
      <SummaryRegion
        query={query}
        years={selection.years}
        taxYear={selection.taxYear}
        isPending={recalc.isPending}
        onYearChange={changeYear}
        onRecalculate={() => setIsConfirming(true)}
      />
      {recalc.error !== null && <ErrorNotice error={recalc.error} onRetry={() => setIsConfirming(true)} />}
      <RecalculateDialog
        open={isConfirming}
        taxYear={selection.taxYear}
        isUnclosed={selection.isUnclosed}
        isFinal={isFinalSummary(query.data)}
        onConfirm={confirm}
        onClose={() => setIsConfirming(false)}
      />
    </div>
  )
}

const isFinalSummary = (summary: TaxSummary | null | undefined): boolean => summary?.status === "FINAL"

/** 세금 요약 탭(v3 §9-2): 연도 선택(최근 6년) · 요약 표 · «세금 재계산»(확인 단계). 서버가 LOCAL 계좌만 지원해 다른 모드는 요청 없이 안내만 */
export function TaxSummaryPanel({ account, selection }: { account: SelectableAccount; selection: TaxYearSelection }) {
  return account.tradingMode === "LOCAL" ? (
    <TaxSummaryContent accountId={account.id} selection={selection} />
  ) : (
    <LocalOnlyNotice />
  )
}
