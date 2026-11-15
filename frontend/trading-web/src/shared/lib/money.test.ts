import { describe, expect, it } from "vitest"

import { requireDecimal } from "./decimal"
import { formatAmount, formatWonSigned } from "./money"

const decimal = requireDecimal

describe("formatAmount — 계좌 통화 기준 금액 표시(AS-02)", () => {
  it("원화는 자리 구분 + «원», 소수부가 모두 0 이면 정수로 보인다", () => {
    expect(formatAmount(decimal("1000000.0000"), "KRW")).toBe("1,000,000원")
  })

  it("원화 소수부가 0 이 아니면 반올림 없이 그대로 보인다", () => {
    expect(formatAmount(decimal("900000.5"), "KRW")).toBe("900,000.5원")
  })

  it("원화 밖은 통화 코드를 앞에 붙이고 소수부를 그대로 둔다", () => {
    expect(formatAmount(decimal("1234.50"), "USD")).toBe("USD 1,234.50")
  })

  it("손익 표시는 양수에만 «+» 를 붙이고 음수 부호는 그대로, 0 은 부호가 없다(RULE-05)", () => {
    expect(formatAmount(decimal("9995"), "KRW", { signed: true })).toBe("+9,995원")
    expect(formatAmount(decimal("-9995"), "KRW", { signed: true })).toBe("-9,995원")
    expect(formatAmount(decimal("0"), "KRW", { signed: true })).toBe("0원")
    expect(formatAmount(decimal("5"), "USD", { signed: true })).toBe("USD +5")
  })

  it("단위 없는 부호 표시(표 셀용): 양수 «+», 음수 «-», 소수부가 모두 0 이면 정수", () => {
    expect(formatWonSigned(decimal("9995.0000"))).toBe("+9,995")
    expect(formatWonSigned(decimal("-5000.5"))).toBe("-5,000.5")
    expect(formatWonSigned(decimal("0.0000"))).toBe("0")
    expect(formatWonSigned(null)).toBe("-")
  })

  it("값이 없으면 단위 없이 «-»", () => {
    expect(formatAmount(null, "KRW")).toBe("-")
    expect(formatAmount(undefined, "USD")).toBe("-")
  })
})
