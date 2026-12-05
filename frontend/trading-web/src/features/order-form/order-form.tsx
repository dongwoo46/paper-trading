import { useId, type FormEvent } from "react"

import type { SelectableAccount } from "@/shared/api/accounts"
import type { OrderSelection } from "@/shared/api/orders"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { ErrorNotice } from "@/shared/ui/error-notice"

import { NeedsCheckNotice, PendingOrderLine } from "./needs-check-notice"
import { OrderConfirmDialog } from "./order-confirm-dialog"
import type { OrderContent } from "./order-draft"
import { OrderFields } from "./order-fields"
import { OrderLimits } from "./order-limits"
import { useOrderForm } from "./use-order-form"

type OrderFormProps = {
  account: SelectableAccount
  /** 종목 조회로 정한 주문 대상, 정하기 전에는 null */
  selection: OrderSelection | null
}

/** error 는 서버가 받지 않았음이 확실한 거절만, unconfirmedContent 는 접수 여부를 모른 채 확인 중인 주문, needsCheckContent 는 재전송이 풀리지 않아 사람이 미체결 목록으로 확인해야 하는 주문 */
type Feedback = Pick<
  ReturnType<typeof useOrderForm>,
  "error" | "order" | "unconfirmedContent" | "needsCheckContent" | "review" | "startNewOrder"
>

// 접수 여부를 모르는 동안은 «실패» 로 보이지 않게 확인 중임을 알리고(L1), 풀리지 않으면 «확인 필요»(R2-01), 명확한 거절은 «다시 시도» 로 확인 단계를 다시 열며, 성공은 주문 번호를 알림
function SubmitFeedback({ form }: { form: Feedback }) {
  const { error, order, unconfirmedContent, needsCheckContent } = form
  return (
    <>
      {unconfirmedContent !== null && <UnconfirmedNotice content={unconfirmedContent} />}
      {needsCheckContent !== null && <NeedsCheckNotice content={needsCheckContent} onStartNew={form.startNewOrder} />}
      {error !== null && error !== undefined && <ErrorNotice error={error} onRetry={form.review} />}
      {order !== undefined && (
        <p role="status" className="text-sm">
          주문이 접수되었습니다 (주문 번호 {order.orderId})
        </p>
      )}
    </>
  )
}

function UnconfirmedNotice({ content }: { content: OrderContent }) {
  return (
    <div role="status" className="flex flex-col gap-1 rounded-md border p-3 text-sm">
      <p className="font-medium">접수 확인 중</p>
      <p className="text-muted-foreground">
        서버가 주문을 받았는지 확인하고 있습니다. 확인될 때까지 입력이 잠기고 같은 주문을 다시 내지 않습니다. 접수 여부는 아래
        미체결 주문에서도 볼 수 있습니다.
      </p>
      <PendingOrderLine content={content} />
    </div>
  )
}

type ButtonsProps = { isLocked: boolean; isBusy: boolean; onReset: () => void }

function FormButtons({ isLocked, isBusy, onReset }: ButtonsProps) {
  return (
    <div className="flex gap-2">
      <Button type="submit" disabled={isLocked || isBusy}>
        주문 확인
      </Button>
      <Button type="button" variant="outline" disabled={isBusy} onClick={onReset}>
        초기화
      </Button>
    </div>
  )
}

function FormHeading({ id, reason }: { id: string; reason: string | null }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="text-base font-medium">
          주문 폼
        </h2>
        <Badge variant="secondary">주문 출처: 수동</Badge>
      </div>
      {reason !== null && <p className="text-sm text-muted-foreground">{reason}</p>}
    </>
  )
}

/** 주문 폼 영역(v3 §6-2): «주문 출처: 수동» + 입력 + 확인 단계. 정정·메모 칸은 §11 API 대기라 없음 */
export function OrderForm({ account, selection }: OrderFormProps) {
  const headingId = useId()
  const form = useOrderForm(account, selection)
  const isLocked = form.reason !== null
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    form.review()
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <FormHeading id={headingId} reason={form.reason} />
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <OrderFields
          draft={form.draft}
          onChange={form.changeDraft}
          errors={form.errors}
          showErrors={form.showErrors}
          locked={isLocked || form.isBusy}
          canOrderAtMarket={form.canOrderAtMarket}
          explainMarketBlocked={form.explainMarketBlocked}
        />
        <OrderLimits selection={selection} side={form.draft.orderSide} />
        <SubmitFeedback form={form} />
        <FormButtons isLocked={isLocked} isBusy={form.isBusy} onReset={form.reset} />
      </form>
      <OrderConfirmDialog
        content={form.pendingContent}
        isSending={form.isSending}
        onConfirm={form.confirm}
        onClose={form.closeConfirm}
      />
    </section>
  )
}
