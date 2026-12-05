import { useId, type ReactNode } from "react"

import { ORDER_STATUSES, type OrderSide, type OrderStatus } from "@/shared/api/orders"
import { ORDER_STATUS_LABEL, SIDE_LABEL } from "@/shared/lib/order-labels"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import { DATE_INPUT_MAX, type HistoryFilterDraft, type SideFilter } from "./order-history-filter"

type DraftProps = { draft: HistoryFilterDraft; onDraftChange: (draft: HistoryFilterDraft) => void }

type FilterFormProps = DraftProps & {
  side: SideFilter
  /** 입력 오류(예: 시작일 > 종료일), 있으면 요청하지 않음 */
  error: string | null
  /** 구분은 요청 없이 거르므로 바로 적용 */
  onSideChange: (side: SideFilter) => void
  onSubmit: () => void
  onReset: () => void
}

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
    </div>
  )
}

function PeriodFields({ draft, onDraftChange }: DraftProps) {
  return (
    <>
      <Field label="시작일">
        {(id) => (
          <Input
            id={id}
            type="date"
            max={DATE_INPUT_MAX}
            value={draft.fromDate}
            onChange={(event) => onDraftChange({ ...draft, fromDate: event.target.value })}
          />
        )}
      </Field>
      <Field label="종료일">
        {(id) => (
          <Input
            id={id}
            type="date"
            max={DATE_INPUT_MAX}
            value={draft.toDate}
            onChange={(event) => onDraftChange({ ...draft, toDate: event.target.value })}
          />
        )}
      </Field>
    </>
  )
}

function TickerField({ draft, onDraftChange }: DraftProps) {
  return (
    <Field label="종목">
      {(id) => (
        <Input
          id={id}
          value={draft.ticker}
          placeholder="종목 코드"
          onChange={(event) => onDraftChange({ ...draft, ticker: event.target.value })}
        />
      )}
    </Field>
  )
}

function SideField({ side, onChange }: { side: SideFilter; onChange: (side: SideFilter) => void }) {
  return (
    <Field label="구분">
      {(id) => (
        <NativeSelect id={id} value={side} onChange={(event) => onChange(event.target.value as SideFilter)}>
          <NativeSelectOption value="ALL">전체</NativeSelectOption>
          {(Object.keys(SIDE_LABEL) as OrderSide[]).map((value) => (
            <NativeSelectOption key={value} value={value}>
              {SIDE_LABEL[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </Field>
  )
}

function StatusField({ draft, onDraftChange }: DraftProps) {
  return (
    <Field label="상태">
      {(id) => (
        <NativeSelect
          id={id}
          value={draft.status}
          onChange={(event) => onDraftChange({ ...draft, status: event.target.value as OrderStatus | "" })}
        >
          <NativeSelectOption value="">전체</NativeSelectOption>
          {ORDER_STATUSES.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {ORDER_STATUS_LABEL[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </Field>
  )
}

/** A 필터(v3 §7-1): 기간·종목·구분·상태. 계좌는 상단 바 선택 계좌, 출처·전략은 3단계에 붙임. 기간·종목·상태는 «조회» 를 눌러야 요청 */
export function OrderHistoryFilterForm({ side, error, onSideChange, onSubmit, onReset, ...draftProps }: FilterFormProps) {
  return (
    <form
      aria-label="주문 필터"
      // 날짜 검증 문구는 periodError 한 곳에서만 보임(브라우저 기본 검증 말풍선이 먼저 막으면 «조회» 가 문구 없이 멈춘 것처럼 보임)
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <PeriodFields {...draftProps} />
        <TickerField {...draftProps} />
        <SideField side={side} onChange={onSideChange} />
        <StatusField {...draftProps} />
        <Button type="submit">조회</Button>
        <Button type="button" variant="outline" onClick={onReset}>
          초기화
        </Button>
      </div>
      {error !== null && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
