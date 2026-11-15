import type { DecimalString } from "@/shared/lib/decimal"

import {
  decodeArray,
  decodeDecimal,
  decodeEmptyBody,
  decodeNullable,
  decodeObject,
  decodeOneOf,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { ApiError } from "./error"
import { requestJson } from "./http"
import { decodeMarketType, type MarketType } from "./market-type"

/** 백엔드 OrderType.kt · OrderSide.kt · OrderCondition.kt(GTD 는 만료 시각이 필요해 폼에서 뺌) · OrderStatus.kt */
export const ORDER_TYPES = ["MARKET", "LIMIT"] as const
export const ORDER_SIDES = ["BUY", "SELL"] as const
export const ORDER_CONDITIONS = ["DAY", "GTC", "IOC", "FOK"] as const
export const ORDER_STATUSES = ["PENDING", "PARTIAL", "FILLED", "CANCELLED", "REJECTED"] as const
const ALL_ORDER_CONDITIONS = [...ORDER_CONDITIONS, "GTD"] as const

export type OrderType = (typeof ORDER_TYPES)[number]
export type OrderSide = (typeof ORDER_SIDES)[number]
export type OrderCondition = (typeof ALL_ORDER_CONDITIONS)[number]
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** OrderResponse.kt */
export type Order = {
  orderId: number
  ticker: string
  marketType: MarketType
  orderType: OrderType
  orderSide: OrderSide
  orderCondition: OrderCondition
  orderStatus: OrderStatus
  quantity: DecimalString
  filledQuantity: DecimalString
  limitPrice: DecimalString | null
  avgFilledPrice: DecimalString | null
  fee: DecimalString
  createdAt: string
}

/** PlaceOrderRequest.kt 중 수동 주문이 보내는 필드, 수량·가격은 10진 문자열 */
export type PlaceOrderRequest = {
  ticker: string
  marketType: MarketType
  orderType: OrderType
  orderSide: OrderSide
  orderCondition: (typeof ORDER_CONDITIONS)[number]
  quantity: DecimalString
  limitPrice: DecimalString | null
  idempotencyKey: string
}

/** 주문 대상 종목(종목 헤더가 정하고 주문 폼이 씀) */
export type OrderSelection = Pick<PlaceOrderRequest, "ticker" | "marketType">

const decodeOrder = decodeObject<Order>({
  orderId: decodeSafeInteger,
  ticker: decodeString,
  marketType: decodeMarketType,
  orderType: decodeOneOf(ORDER_TYPES),
  orderSide: decodeOneOf(ORDER_SIDES),
  orderCondition: decodeOneOf(ALL_ORDER_CONDITIONS),
  orderStatus: decodeOneOf(ORDER_STATUSES),
  quantity: decodeDecimal,
  filledQuantity: decodeDecimal,
  limitPrice: decodeNullable(decodeDecimal),
  avgFilledPrice: decodeNullable(decodeDecimal),
  fee: decodeDecimal,
  createdAt: decodeString,
})

const decodeOrders = decodeArray(decodeOrder)

const ordersUrl = (accountId: number) => `/api/v1/accounts/${accountId}/orders`

/** OrderResponse.kt ExecutionResponse */
export type Execution = {
  executionId: number
  executedQuantity: DecimalString
  executedPrice: DecimalString
  fee: DecimalString
  executedAt: string
}

const decodeExecutions = decodeArray(
  decodeObject<Execution>({
    executionId: decodeSafeInteger,
    executedQuantity: decodeDecimal,
    executedPrice: decodeDecimal,
    fee: decodeDecimal,
    executedAt: decodeString,
  })
)

/** 주문 목록 필터(OrderController.kt:57-73), 기간은 Instant ISO 문자열, 정하지 않은 값은 보내지 않음 */
export type OrderListFilter = {
  ticker?: string
  status?: OrderStatus
  createdFrom?: string
  createdTo?: string
}

/** 최신 주문이 위(주문번호는 증가 정수) */
const byNewest = (a: Order, b: Order) => b.orderId - a.orderId

/** GET …/orders?status=, 상태 필터가 하나만 되어 PENDING·PARTIAL 을 각각 받아 합침(한쪽 실패면 전체 실패) */
export async function fetchOpenOrders(accountId: number, signal?: AbortSignal): Promise<Order[]> {
  const [pending, partial] = await Promise.all(
    (["PENDING", "PARTIAL"] as const).map((status) =>
      requestJson(`${ordersUrl(accountId)}?status=${status}`, decodeOrders, { signal })
    )
  )
  return [...pending, ...partial].sort(byNewest)
}

/** GET …/orders?ticker&status&createdFrom&createdTo, 서버 페이징 없음(전체 목록) */
export async function fetchOrders(
  accountId: number,
  filter: OrderListFilter,
  signal?: AbortSignal
): Promise<Order[]> {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(filter)) {
    if (value !== undefined && value !== "") query.set(name, value)
  }
  const suffix = query.size === 0 ? "" : `?${query}`
  const orders = await requestJson(`${ordersUrl(accountId)}${suffix}`, decodeOrders, { signal })
  return [...orders].sort(byNewest)
}

/** GET …/orders/{id}/executions, 주문 한 건의 체결 목록 */
export function fetchOrderExecutions(
  accountId: number,
  orderId: number,
  signal?: AbortSignal
): Promise<Execution[]> {
  return requestJson(`${ordersUrl(accountId)}/${orderId}/executions`, decodeExecutions, { signal })
}

// 가정(사람 미결정, 되돌리기 쉬움): 주문 POST 제한 시간 10초
export const ORDER_REQUEST_TIMEOUT_MS = 10_000

/** POST …/orders, 같은 멱등키면 서버가 먼저 만든 주문을 돌려줌(OrderCommandService.kt:51) */
export function placeOrder(accountId: number, request: PlaceOrderRequest): Promise<Order> {
  const { limitPrice, ...rest } = request
  const body = limitPrice === null ? rest : { ...rest, limitPrice }
  return requestJson(ordersUrl(accountId), decodeOrder, {
    method: "POST",
    body,
    timeoutMs: ORDER_REQUEST_TIMEOUT_MS,
  })
}

// 가정(사람 미결정): 408·429 는 서버가 처리했을 수 있어 «모름», 그 밖 4xx 는 명확한 거절
const UNKNOWN_CLIENT_ERROR_STATUSES: readonly number[] = [408, 429]

/** 서버가 주문을 받지 않았음이 확실한 실패(검증·권한 4xx)만 true. 연결 실패·시간 초과·5xx·2xx 해독 실패는 접수 여부를 모름 */
export function isDefiniteRejection(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.kind !== "http") return false
  const isClientError = error.status >= 400 && error.status < 500
  return isClientError && !UNKNOWN_CLIENT_ERROR_STATUSES.includes(error.status)
}

/** DELETE …/orders/{id}, 204 */
export function cancelOrder(accountId: number, orderId: number): Promise<undefined> {
  return requestJson(`${ordersUrl(accountId)}/${orderId}`, decodeEmptyBody, { method: "DELETE" })
}
