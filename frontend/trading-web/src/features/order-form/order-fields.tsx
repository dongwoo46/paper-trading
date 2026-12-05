import { useId } from "react"

import { ORDER_CONDITIONS, ORDER_SIDES } from "@/shared/api/orders"
import { ORDER_TYPE_LABEL, SIDE_LABEL } from "@/shared/lib/order-labels"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import type { DraftErrors, OrderCondition, OrderDraft } from "./order-draft"

type OrderFieldsProps = {
  draft: OrderDraft
  onChange: (patch: Partial<OrderDraft>) => void
  errors: DraftErrors
  /** 제출을 시도한 뒤에만 입력 오류를 보임(FE41) */
  showErrors: boolean
  locked: boolean
  canOrderAtMarket: boolean
  /** 시세를 확인한 결과 현재가가 없을 때만 시장가가 막힌 이유를 보임 */
  explainMarketBlocked: boolean
}

type FieldProps = Pick<OrderFieldsProps, "draft" | "onChange" | "locked">

type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  disabled: boolean
}

function TextField({ label, value, onChange, error, disabled }: TextFieldProps) {
  const inputId = useId()
  const errorId = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        value={value}
        inputMode="decimal"
        autoComplete="off"
        disabled={disabled}
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? undefined : errorId}
        onChange={(event) => onChange(event.target.value)}
      />
      {error !== undefined && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

function SideRadios({ draft, onChange, locked }: FieldProps) {
  return (
    <fieldset className="flex items-center gap-4">
      <legend className="mb-1.5 text-sm font-medium">주문 구분</legend>
      {ORDER_SIDES.map((side) => (
        <Label key={side} className="gap-1.5 font-normal">
          <input
            type="radio"
            name="orderSide"
            value={side}
            checked={draft.orderSide === side}
            disabled={locked}
            onChange={() => onChange({ orderSide: side })}
          />
          {SIDE_LABEL[side]}
        </Label>
      ))}
    </fieldset>
  )
}

function OrderTypeSelect({ draft, onChange, locked, canOrderAtMarket }: FieldProps & { canOrderAtMarket: boolean }) {
  const selectId = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={selectId}>주문 유형</Label>
      <NativeSelect
        id={selectId}
        value={draft.orderType}
        disabled={locked}
        onChange={(event) => onChange({ orderType: event.target.value as OrderDraft["orderType"] })}
      >
        <NativeSelectOption value="LIMIT">{ORDER_TYPE_LABEL.LIMIT}</NativeSelectOption>
        <NativeSelectOption value="MARKET" disabled={!canOrderAtMarket}>
          {ORDER_TYPE_LABEL.MARKET}
        </NativeSelectOption>
      </NativeSelect>
    </div>
  )
}

function OrderConditionSelect({ draft, onChange, locked }: FieldProps) {
  const selectId = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={selectId}>주문 조건</Label>
      <NativeSelect
        id={selectId}
        value={draft.orderCondition}
        disabled={locked}
        onChange={(event) => onChange({ orderCondition: event.target.value as OrderCondition })}
      >
        {ORDER_CONDITIONS.map((condition) => (
          <NativeSelectOption key={condition} value={condition}>
            {condition}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

/** 주문 입력 칸: 구분·유형·조건·가격(지정가만)·수량. 호가단위·빠른 비율·메모는 §11 API 대기라 없음 */
export function OrderFields({ errors, showErrors, canOrderAtMarket, explainMarketBlocked, ...field }: OrderFieldsProps) {
  const { draft, onChange, locked } = field

  return (
    <div className="flex flex-col gap-4">
      <SideRadios {...field} />
      <div className="flex flex-wrap gap-4">
        <OrderTypeSelect {...field} canOrderAtMarket={canOrderAtMarket} />
        <OrderConditionSelect {...field} />
      </div>
      {explainMarketBlocked && (
        <p className="text-sm text-muted-foreground">현재가가 없어 시장가 주문을 낼 수 없습니다</p>
      )}
      {draft.orderType === "LIMIT" && (
        <TextField
          label="가격"
          value={draft.limitPrice}
          onChange={(limitPrice) => onChange({ limitPrice })}
          error={showErrors ? errors.limitPrice : undefined}
          disabled={locked}
        />
      )}
      <TextField
        label="수량"
        value={draft.quantity}
        onChange={(quantity) => onChange({ quantity })}
        error={showErrors ? errors.quantity : undefined}
        disabled={locked}
      />
    </div>
  )
}
