import { decimalSign, formatDecimal, formatWon, type DecimalString } from "./decimal"

type FormatAmountOptions = {
  /** RULE-05 부호 병기, 양수만 «+», 0 은 부호 없음 */
  signed?: boolean
}

/** 단위 없는 부호 병기 표시(표 셀용), AS-02 소수부가 모두 0 이면 정수, 값 없음 «-» */
export function formatWonSigned(value: DecimalString | null | undefined): string {
  if (value == null) return "-"
  return `${decimalSign(value) > 0 ? "+" : ""}${formatWon(value)}`
}

/** 계좌 통화 기준 금액 표시: KRW «1,000원», 그 밖은 «USD 1,000», 값 없음 «-» (산술 없음, 서버 값 그대로) */
export function formatAmount(
  value: DecimalString | null | undefined,
  currency: string,
  options: FormatAmountOptions = {}
): string {
  if (value == null) return "-"
  const isWon = currency === "KRW"
  const plus = options.signed && decimalSign(value) > 0 ? "+" : ""
  const text = `${plus}${isWon ? formatWon(value) : formatDecimal(value)}`
  return isWon ? `${text}원` : `${currency} ${text}`
}
