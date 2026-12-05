import type { DecimalString } from "@/shared/lib/decimal"

import { SELECTABLE_MODES, type SelectableTradingMode } from "./accounts"
import {
  decodeBoolean,
  decodeDecimal,
  decodeNullable,
  decodeObject,
  decodeOneOf,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { requestJson } from "./http"

/** AccountResponse.kt 중 계좌 카드·요약이 쓰는 필드, 금액은 숫자 토큰 원문 */
export type AccountDetail = {
  id: number
  accountName: string
  tradingMode: SelectableTradingMode
  deposit: DecimalString
  availableDeposit: DecimalString
  lockedDeposit: DecimalString
  baseCurrency: string
  externalAccountId: string | null
  isActive: boolean
}

const decodeAccountDetail = decodeObject<AccountDetail>({
  id: decodeSafeInteger,
  accountName: decodeString,
  tradingMode: decodeOneOf(SELECTABLE_MODES),
  deposit: decodeDecimal,
  availableDeposit: decodeDecimal,
  lockedDeposit: decodeDecimal,
  baseCurrency: decodeString,
  externalAccountId: decodeNullable(decodeString),
  isActive: decodeBoolean,
})

/** GET /api/v1/accounts/{id} */
export function fetchAccountDetail(accountId: number, signal?: AbortSignal): Promise<AccountDetail> {
  return requestJson(`/api/v1/accounts/${accountId}`, decodeAccountDetail, { signal })
}
