import { useState } from "react"

import { useCurrentPrice } from "@/features/stock-header/use-current-price"
import type { SelectableAccount } from "@/shared/api/accounts"
import type { OrderSelection } from "@/shared/api/orders"

import {
  buildOrderContent,
  EMPTY_DRAFT,
  validateDraft,
  type OrderContent,
  type OrderDraft,
} from "./order-draft"
import type { OrderAttempt } from "./order-attempt-store"
import { useOrderSubmit } from "./use-order-submit"

// EDGE-04·v2 §5-16: 폼을 쓸 수 없는 이유
function lockedReason(account: SelectableAccount, selection: OrderSelection | null): string | null {
  if (!account.isActive) return "비활성 계좌라 주문할 수 없습니다"
  return selection === null ? "종목을 먼저 조회하세요" : null
}

/** 입력 중인 주문서와 제출 시도 여부(시도 뒤에만 입력 오류를 보임) */
function useDraft() {
  const [draft, setDraft] = useState<OrderDraft>(EMPTY_DRAFT)
  const [showErrors, setShowErrors] = useState(false)

  return {
    draft,
    showErrors,
    markSubmitted: () => setShowErrors(true),
    change: (patch: Partial<OrderDraft>) => setDraft((current) => ({ ...current, ...patch })),
    clear: () => {
      setDraft(EMPTY_DRAFT)
      setShowErrors(false)
    },
  }
}

type Submit = ReturnType<typeof useOrderSubmit>

type Pending = { content: OrderContent; openedAtSerial: number }

/** 확인 단계: 확인(confirm)을 눌러야만 전송함. 열린 뒤 제출이 시작돼 보내는 중인 동안만 열려 있고, 그 제출이 확정·거절·접수 확인 중으로 끝나면 닫힘(시도 번호로 판단) */
function useConfirmStep(submit: Submit, onSent: () => void) {
  const [pending, setPending] = useState<Pending | null>(null)
  const serial = submit.attempt?.serial ?? 0
  const isOpen = pending !== null && (serial === pending.openedAtSerial || submit.attempt?.phase === "sending")
  const pendingContent = isOpen ? pending.content : null

  return {
    pendingContent,
    open: (content: OrderContent) => setPending({ content, openedAtSerial: serial }),
    // 진행 중에는 Esc·바깥 클릭으로 닫히지 않음(렌더 값이 아닌 저장소의 지금 값으로 판단)
    close: () => {
      if (!submit.isActive()) setPending(null)
    },
    confirm: () => {
      if (pendingContent !== null) submit.send(pendingContent, onSent)
    },
  }
}

/** 화면이 읽는 시도 상태. 보내는 중·접수 여부 모름·확인 필요(isBusy)에는 입력·초기화를 잠가 새 멱등키가 나갈 길을 막고, 대화상자가 닫힌 채 진행 중이면 «접수 확인 중», 확인 필요면 «접수 여부 확인 필요» 내용을 보임 */
function attemptView(attempt: OrderAttempt | null, isDialogOpen: boolean) {
  const phase = attempt?.phase
  const isInFlight = phase === "sending" || phase === "unconfirmed"
  return {
    isSending: phase === "sending",
    isBusy: isInFlight || phase === "needsCheck",
    unconfirmedContent: isInFlight && !isDialogOpen ? (attempt?.content ?? null) : null,
    needsCheckContent: phase === "needsCheck" ? (attempt?.content ?? null) : null,
    error: phase === "rejected" ? attempt?.error : null,
    order: phase === "confirmed" ? (attempt?.order ?? undefined) : undefined,
  }
}

/** 입력·시도를 비우는 두 길. 시도 기록이 지워지면 시도 번호가 0 으로 돌아가 남은 확인 요청이 다시 열릴 수 있어 확인 단계도 함께 닫음 */
function useResetActions(clear: () => void, submit: Submit, step: ReturnType<typeof useConfirmStep>) {
  return {
    reset: () => {
      clear()
      submit.reset()
      step.close()
    },
    /** «확인 필요» 에서 경고를 거친 뒤: 그 시도를 버리고 폼을 비움(다음 제출은 새 키). 다른 단계에서는 저장소가 거부해 아무 일도 없음 */
    startNewOrder: () => {
      if (!submit.abandon()) return
      clear()
      step.close()
    },
  }
}

/** 주문 폼 상태: 입력 → 확인 단계 → 전송 */
export function useOrderForm(account: SelectableAccount, selection: OrderSelection | null) {
  const { draft, showErrors, markSubmitted, change, clear } = useDraft()
  const submit = useOrderSubmit(account.id)
  const step = useConfirmStep(submit, clear)
  const price = useCurrentPrice(selection?.ticker ?? null)

  const canOrderAtMarket = price.data != null
  const errors = validateDraft(draft, canOrderAtMarket)

  /** 검증을 통과하면 확인 단계를 연다(요청은 보내지 않음) */
  const review = () => {
    markSubmitted()
    if (selection === null || Object.keys(errors).length > 0) return
    step.open(buildOrderContent(draft, selection))
  }

  return {
    draft,
    changeDraft: change,
    errors,
    showErrors,
    reason: lockedReason(account, selection),
    canOrderAtMarket,
    // 시세를 확인한 결과 현재가가 없을 때만 시장가가 막힌 이유를 보임
    explainMarketBlocked: selection !== null && !canOrderAtMarket && price.status !== "pending",
    pendingContent: step.pendingContent,
    closeConfirm: step.close,
    confirm: step.confirm,
    review,
    ...useResetActions(clear, submit, step),
    ...attemptView(submit.attempt, step.pendingContent !== null),
  }
}
