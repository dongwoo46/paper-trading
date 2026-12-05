import {
  decodeArray,
  decodeBoolean,
  decodeObject,
  decodeSafeInteger,
  decodeString,
  type Decoder,
} from "./decode"
import { requestJson } from "./http"

// AS-06: KIS_LIVE·UPBIT_LIVE(토스 머지 뒤 TOSS_LIVE 포함)는 원장 대상이 아니라 선택에서 뺌
export const SELECTABLE_MODES = ["LOCAL", "KIS_PAPER"] as const

export type SelectableTradingMode = (typeof SELECTABLE_MODES)[number]

export type SelectableAccount = {
  id: number
  accountName: string
  tradingMode: SelectableTradingMode
  isActive: boolean
}

type AccountRow = Omit<SelectableAccount, "tradingMode"> & { tradingMode: string }

export const isSelectableMode = (mode: string): mode is SelectableTradingMode =>
  (SELECTABLE_MODES as readonly string[]).includes(mode)

const decodeAccountRows = decodeArray(
  decodeObject<AccountRow>({
    id: decodeSafeInteger,
    accountName: decodeString,
    tradingMode: decodeString,
    isActive: decodeBoolean,
  })
)

// 거래 모드는 문자열로 받아 거름, 모르는 새 값 하나가 목록 전체를 오류로 만들지 않게
export const decodeSelectableAccounts: Decoder<SelectableAccount[]> = (value, path) =>
  decodeAccountRows(value, path).flatMap((row) =>
    isSelectableMode(row.tradingMode)
      ? [{ ...row, tradingMode: row.tradingMode }]
      : []
  )

/** GET /api/v1/accounts */
export function fetchSelectableAccounts(signal?: AbortSignal): Promise<SelectableAccount[]> {
  return requestJson("/api/v1/accounts", decodeSelectableAccounts, { signal })
}
