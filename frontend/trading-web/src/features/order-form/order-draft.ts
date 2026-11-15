import type { OrderSelection, OrderSide, OrderType, PlaceOrderRequest } from "@/shared/api/orders"
import { decimalSign, normalizeDecimal, type DecimalString } from "@/shared/lib/decimal"

export type OrderCondition = PlaceOrderRequest["orderCondition"]

/** 입력 칸 그대로의 주문서(수량·가격은 사용자가 쓴 문자열) */
export type OrderDraft = {
  orderSide: OrderSide
  orderType: OrderType
  orderCondition: OrderCondition
  quantity: string
  limitPrice: string
}

export type DraftErrors = { quantity?: string; limitPrice?: string; orderType?: string }

// 가장 흔한 주문: 지정가 매수·당일, 현재가가 없을 때도 막히지 않는 유형
export const EMPTY_DRAFT: OrderDraft = {
  orderSide: "BUY",
  orderType: "LIMIT",
  orderCondition: "DAY",
  quantity: "",
  limitPrice: "",
}

const PLAIN_DECIMAL = /^\d+(\.\d+)?$/

/** 사용자가 쓴 값을 바꾸지 않도록 지수·부호·자리 구분을 받지 않고(FE36 규칙 3), 0 이하는 거부 */
export function parsePositiveDecimal(text: string): DecimalString | null {
  const trimmed = text.trim()
  if (!PLAIN_DECIMAL.test(trimmed)) return null
  const value = normalizeDecimal(trimmed)
  return value !== null && decimalSign(value) > 0 ? value : null
}

// 서버 열 scale 에 맞춘 소수 자릿수 상한(사람 결정 2026-11-15): 수량 8자리·지정가 4자리, 넘으면 서버가 조용히 반올림함
const MAX_QUANTITY_PLACES = 8
const MAX_PRICE_PLACES = 4

/** 소수점 뒤에 쓴 글자 수(끝자리 0 포함, 산술 없음) */
function fractionPlaces(text: string): number {
  const trimmed = text.trim()
  const dot = trimmed.indexOf(".")
  return dot === -1 ? 0 : trimmed.length - dot - 1
}

/** 자릿수 상한 안의 양수만 통과 */
function parseWithin(text: string, maxPlaces: number): DecimalString | null {
  return fractionPlaces(text) > maxPlaces ? null : parsePositiveDecimal(text)
}

function placesError(text: string, maxPlaces: number, label: string): string | null {
  const isTooLong = parsePositiveDecimal(text) !== null && fractionPlaces(text) > maxPlaces
  return isTooLong ? `${label}은 소수 ${maxPlaces}자리까지 입력할 수 있습니다` : null
}

/** 서버가 거절할 값을 제출 전에 막음. 호가단위·한도 검증은 서버 계산이 필요해 API 대기(v3 §11) */
export function validateDraft(draft: OrderDraft, canOrderAtMarket: boolean): DraftErrors {
  const errors: DraftErrors = {}
  if (parseWithin(draft.quantity, MAX_QUANTITY_PLACES) === null) {
    errors.quantity =
      placesError(draft.quantity, MAX_QUANTITY_PLACES, "수량") ?? "0보다 큰 수량을 입력하세요"
  }
  if (draft.orderType === "LIMIT" && parseWithin(draft.limitPrice, MAX_PRICE_PLACES) === null) {
    errors.limitPrice =
      placesError(draft.limitPrice, MAX_PRICE_PLACES, "가격") ?? "0보다 큰 가격을 입력하세요"
  }
  if (draft.orderType === "MARKET" && !canOrderAtMarket) {
    errors.orderType = "현재가가 없어 시장가 주문을 낼 수 없습니다"
  }
  return errors
}

/** 멱등키를 뺀 주문 내용 */
export type OrderContent = Omit<PlaceOrderRequest, "idempotencyKey">

/** 검증을 통과한 주문서 → 주문 내용. 통과 못 한 값은 호출 순서 오류라 던짐 */
export function buildOrderContent(draft: OrderDraft, selection: OrderSelection): OrderContent {
  const quantity = parseWithin(draft.quantity, MAX_QUANTITY_PLACES)
  const limitPrice = draft.orderType === "LIMIT" ? parseWithin(draft.limitPrice, MAX_PRICE_PLACES) : null
  if (quantity === null || (draft.orderType === "LIMIT" && limitPrice === null)) {
    throw new Error("검증을 거치지 않은 주문서입니다.")
  }
  return {
    ticker: selection.ticker,
    marketType: selection.marketType,
    orderType: draft.orderType,
    orderSide: draft.orderSide,
    orderCondition: draft.orderCondition,
    quantity,
    limitPrice,
  }
}

export function buildOrderRequest(
  draft: OrderDraft,
  selection: OrderSelection,
  idempotencyKey: string
): PlaceOrderRequest {
  return { ...buildOrderContent(draft, selection), idempotencyKey }
}

/** 멱등키를 뺀 주문 내용 서명: 같은 내용의 재시도인지 가림(키가 같으면 서버가 먼저 만든 주문을 돌려주므로 내용이 바뀌면 새 키) */
export function payloadSignature(request: OrderContent): string {
  return JSON.stringify([
    request.ticker,
    request.marketType,
    request.orderType,
    request.orderSide,
    request.orderCondition,
    request.quantity,
    request.limitPrice,
  ])
}
