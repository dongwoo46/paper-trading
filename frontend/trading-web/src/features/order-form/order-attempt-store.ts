import type { QueryClient } from "@tanstack/react-query"

import { ApiError } from "@/shared/api/error"
import { isDefiniteRejection, placeOrder, type Order } from "@/shared/api/orders"
import { accountLedgerKeys, queryKeys } from "@/shared/api/query-keys"
import { createIdempotencyKey } from "@/shared/lib/idempotency"

import { payloadSignature, type OrderContent } from "./order-draft"

// 가정(사람 미결정, 되돌리기 쉬움): 접수 여부를 모를 때 3초 간격으로 같은 키·같은 본문을 다시 보냄, 횟수 상한 없음(실패 단정 금지)
export const ORDER_RETRY_DELAY_MS = 3_000

// 가정(사람 미결정, FLAG-22): 모름 뒤 «응답은 왔는데 접수 여부를 못 가리는» 결과(4xx·2xx 해독 실패)가 연속 3번이면 «접수 여부 확인 필요»
export const ORDER_NEEDS_CHECK_AFTER = 3

/**
 * sending 보내는 중 · unconfirmed 접수 여부 모름(재전송 중) · needsCheck 재전송이 풀리지 않아 사람이 미체결 목록으로 확인해야 함(재전송은 계속)
 * · rejected 서버가 받지 않음이 확실 · confirmed 서버 응답으로 확정
 */
export type AttemptPhase = "sending" | "unconfirmed" | "needsCheck" | "rejected" | "confirmed"

export type OrderAttempt = {
  readonly key: string
  readonly content: OrderContent
  readonly signature: string
  /** 제출마다 1씩 늘어나는 번호, 확인 대화상자가 어느 제출에 속하는지 가리는 용도 */
  readonly serial: number
  readonly phase: AttemptPhase
  /** 한 번이라도 접수 여부를 모른 키는 뒤 응답이 4xx 여도 거절로 확정하지 않음(앞 전송은 접수됐을 수 있음, R2-01) */
  readonly wasUnknown: boolean
  /** 모름 뒤 연속으로 받은 «응답은 왔으나 접수 여부를 못 가리는» 결과 수 */
  readonly unusableStreak: number
  readonly order: Order | null
  /** 거절일 때만 값이 있음, ErrorNotice 가 ApiError 로 읽음 */
  readonly error: unknown
}

/**
 * 한 계좌의 주문 시도(RULE-04·EDGE-01). 화면(React)이 아닌 QueryClient 에 붙어 계좌 왕복·대화상자 닫힘에도 살아남는다.
 * 접수 여부를 모르는 동안에는 새 제출·초기화를 받지 않아 새 멱등키가 나갈 길이 없다.
 */
export class OrderAttemptStore {
  private attempt: OrderAttempt | null = null
  private serial = 0
  private onConfirmed: (() => void) | undefined
  private readonly listeners = new Set<() => void>()
  private retryTimer: ReturnType<typeof setTimeout> | undefined

  private readonly queryClient: QueryClient
  private readonly accountId: number

  constructor(queryClient: QueryClient, accountId: number) {
    this.queryClient = queryClient
    this.accountId = accountId
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  snapshot = (): OrderAttempt | null => this.attempt

  isActive = (): boolean => {
    const phase = this.attempt?.phase
    return phase === "sending" || phase === "unconfirmed" || phase === "needsCheck"
  }

  /** 새 제출, 진행 중이면 받지 않고 false. 거절 뒤 같은 내용이면 같은 키, 내용이 바뀌었거나 확정·초기화 뒤면 새 키. onConfirmed 는 확정 때 한 번(화면이 닫혀 있으면 무해한 빈 호출) */
  submit = (content: OrderContent, onConfirmed?: () => void): boolean => {
    if (this.isActive()) return false
    const signature = payloadSignature(content)
    const previous = this.attempt
    const reuseKey = previous?.phase === "rejected" && previous.signature === signature
    const key = reuseKey && previous !== null ? previous.key : createIdempotencyKey()
    this.serial += 1
    this.onConfirmed = onConfirmed
    this.set({
      key,
      content,
      signature,
      serial: this.serial,
      phase: "sending",
      wasUnknown: false,
      unusableStreak: 0,
      order: null,
      error: null,
    })
    this.run()
    return true
  }

  /** «확인 필요» 에서 사람이 경고를 보고 새 주문 작성을 고를 때만: 그 시도를 버림(재전송 중단, 다음 제출은 새 키). 다른 단계에서는 false */
  abandon = (): boolean => {
    if (this.attempt?.phase !== "needsCheck") return false
    this.stop()
    this.onConfirmed = undefined
    this.set(null)
    return true
  }

  /** 초기화: 진행 중에는 키를 버릴 수 없어 무시 */
  clear = (): void => {
    if (!this.isActive()) this.set(null)
  }

  /** 화면이 새로 열릴 때 지난 확정·거절 기록 정리(진행 중인 시도는 남김) */
  clearSettled = (): void => {
    if (this.attempt !== null && !this.isActive()) this.set(null)
  }

  stop = (): void => {
    clearTimeout(this.retryTimer)
    this.retryTimer = undefined
  }

  private set(next: OrderAttempt | null): void {
    this.attempt = next
    for (const listener of this.listeners) listener()
  }

  /** 제출·재전송 타이머의 격리 경계: 처리 코드 결함은 기록하고 가둠(시도는 그 단계에 남아 새 키가 나가지 않음) */
  private run(): void {
    this.send().catch((defect: unknown) => {
      console.error("주문 시도 처리 결함", defect)
    })
  }

  private async send(): Promise<void> {
    const current = this.attempt
    if (current === null) return
    let order: Order
    try {
      order = await placeOrder(this.accountId, { ...current.content, idempotencyKey: current.key })
    } catch (error) {
      // http 계층은 취소 외 실패를 전부 ApiError 로 바꿈, 그 밖은 코드 결함이라 접수 실패로 다루지 않음
      if (!(error instanceof ApiError)) throw error
      this.handleFailure(current, error)
      return
    }
    this.handleConfirmed(current, order)
  }

  /** 버려진 시도(abandon)의 늦은 2xx 는 저장소를 되살리지 않고, 접수된 주문이 목록에 보이게 갱신만 함 */
  private handleConfirmed(current: OrderAttempt, order: Order): void {
    if (!this.isCurrent(current)) {
      void this.queryClient.invalidateQueries({ queryKey: queryKeys.orders(this.accountId) })
      return
    }
    this.set({ ...current, phase: "confirmed", order, error: null })
    for (const queryKey of accountLedgerKeys(this.accountId)) {
      void this.queryClient.invalidateQueries({ queryKey })
    }
    const onConfirmed = this.onConfirmed
    this.onConfirmed = undefined
    onConfirmed?.()
  }

  private handleFailure(current: OrderAttempt, error: unknown): void {
    void this.queryClient.invalidateQueries({ queryKey: queryKeys.orders(this.accountId) })
    if (!this.isCurrent(current)) return
    const isRejection = isDefiniteRejection(error)
    if (isRejection && !current.wasUnknown) {
      this.set({ ...current, phase: "rejected", error })
      return
    }
    // 모름이 된 키의 4xx·2xx 해독 실패는 접수 여부를 가리지 못함: 거절로 확정하지 않고 같은 키로 계속 확인
    const isUnusable = isRejection || (error instanceof ApiError && error.kind === "decode")
    const unusableStreak = isUnusable ? current.unusableStreak + 1 : 0
    const needsCheck = current.phase === "needsCheck" || unusableStreak >= ORDER_NEEDS_CHECK_AFTER
    this.set({ ...current, phase: needsCheck ? "needsCheck" : "unconfirmed", wasUnknown: true, unusableStreak })
    this.retryTimer = setTimeout(() => this.run(), ORDER_RETRY_DELAY_MS)
  }

  /** 응답이 돌아온 시도가 아직 이 저장소의 지금 시도인지(abandon·새 제출로 바뀌었으면 false) */
  private isCurrent(attempt: OrderAttempt): boolean {
    return this.attempt?.serial === attempt.serial
  }
}

const stores = new WeakMap<QueryClient, Map<number, OrderAttemptStore>>()

/** QueryClient·계좌별 주문 시도 저장소(같은 인자면 같은 인스턴스) */
export function orderAttemptStore(queryClient: QueryClient, accountId: number): OrderAttemptStore {
  const byAccount = stores.get(queryClient) ?? new Map<number, OrderAttemptStore>()
  stores.set(queryClient, byAccount)
  const existing = byAccount.get(accountId)
  if (existing !== undefined) return existing
  const created = new OrderAttemptStore(queryClient, accountId)
  byAccount.set(accountId, created)
  return created
}

/** 재전송 타이머 정리(시험 뒤처리) */
export function stopOrderAttempts(queryClient: QueryClient): void {
  for (const store of stores.get(queryClient)?.values() ?? []) store.stop()
}
