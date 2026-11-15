import type { DecimalString } from "@/shared/lib/decimal"

import {
  decodeArray,
  decodeDecimal,
  decodeObject,
  decodeString,
} from "./decode"
import { requestJson } from "./http"

/** KisBalancePositionResult.kt 중 대사가 보는 두 필드 */
export type KisBalancePosition = { ticker: string; quantity: DecimalString }

/** KisReconciliationResult.kt, 종목 코드 목록 */
export type KisReconciliation = {
  missingInLocal: string[]
  missingInKis: string[]
  quantityMismatch: string[]
}

/** 예수금·평가금액(주식 평가)은 브로커 연동 화면이 서버 문자열 그대로 표시(합산·변환 없음) */
export type KisBalance = {
  asOf: string
  cashBalance: DecimalString
  marketValue: DecimalString
  positions: KisBalancePosition[]
  reconciliation: KisReconciliation
}

const decodeCodes = decodeArray(decodeString)

const decodeKisBalance = decodeObject<KisBalance>({
  asOf: decodeString,
  cashBalance: decodeDecimal,
  marketValue: decodeDecimal,
  positions: decodeArray(
    decodeObject<KisBalancePosition>({ ticker: decodeString, quantity: decodeDecimal })
  ),
  reconciliation: decodeObject<KisReconciliation>({
    missingInLocal: decodeCodes,
    missingInKis: decodeCodes,
    quantityMismatch: decodeCodes,
  }),
})

/** GET /api/kis/account/balance, 모의 계좌만 쓰므로 mode=PAPER 고정 */
export function fetchKisBalance(accountId: number, signal?: AbortSignal): Promise<KisBalance> {
  return requestJson(`/api/kis/account/balance?accountId=${accountId}&mode=PAPER`, decodeKisBalance, {
    signal,
  })
}
