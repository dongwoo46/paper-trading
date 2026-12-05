import type { DecimalString } from "@/shared/lib/decimal"

import {
  decodeDecimal,
  decodeNullable,
  decodeObject,
  decodeOneOf,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { parseJsonLossless } from "./parse-json"

export type ExecutionEvent = {
  executionId: number
  orderId: number
  ticker: string
  tickerName: string | null
  side: "BUY" | "SELL"
  quantity: DecimalString
  price: DecimalString
  fee: DecimalString
  currency: string
  executedAt: string
}

const decodeEvent = decodeObject<ExecutionEvent>({
  executionId: decodeSafeInteger,
  orderId: decodeSafeInteger,
  ticker: decodeString,
  tickerName: decodeNullable(decodeString),
  side: decodeOneOf(["BUY", "SELL"] as const),
  quantity: decodeDecimal,
  price: decodeDecimal,
  fee: decodeDecimal,
  currency: decodeString,
  executedAt: decodeString,
})

/** 체결 SSE `execution` 이벤트의 data 문자열, 이벤트에 계좌 ID 는 없음(RISK-07) */
export function decodeExecutionEvent(data: string): ExecutionEvent {
  return decodeEvent(parseJsonLossless(data), "execution")
}
