import type { DecimalString } from "@/shared/lib/decimal"

import {
  decodeArray,
  decodeBoolean,
  decodeDecimal,
  decodeNullable,
  decodeObject,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { requestJson } from "./http"

/** AccountResponse.kt 중 계좌 카드 필드. 모드·유형은 모르는 새 값 하나가 목록 전체를 오류로 만들지 않게 문자열로 받음 */
export type AccountCard = {
  id: number
  accountName: string
  accountType: string
  tradingMode: string
  deposit: DecimalString
  availableDeposit: DecimalString
  lockedDeposit: DecimalString
  baseCurrency: string
  externalAccountId: string | null
  isActive: boolean
}

const decodeAccountCards = decodeArray(
  decodeObject<AccountCard>({
    id: decodeSafeInteger,
    accountName: decodeString,
    accountType: decodeString,
    tradingMode: decodeString,
    deposit: decodeDecimal,
    availableDeposit: decodeDecimal,
    lockedDeposit: decodeDecimal,
    baseCurrency: decodeString,
    externalAccountId: decodeNullable(decodeString),
    isActive: decodeBoolean,
  })
)

/** GET /api/v1/accounts, 선택 목록(LOCAL·KIS 모의만)과 달리 실전 모드 계좌까지 카드로 보이려고 거르지 않음(AS-06) */
export function fetchAccountCards(signal?: AbortSignal): Promise<AccountCard[]> {
  return requestJson("/api/v1/accounts", decodeAccountCards, { signal })
}
