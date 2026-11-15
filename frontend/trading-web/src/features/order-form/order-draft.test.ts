import { describe, expect, it } from "vitest"

import {
  buildOrderContent,
  buildOrderRequest,
  EMPTY_DRAFT,
  parsePositiveDecimal,
  payloadSignature,
  validateDraft,
  type OrderDraft,
} from "./order-draft"

const draft = (changes: Partial<OrderDraft> = {}): OrderDraft => ({
  ...EMPTY_DRAFT,
  quantity: "10",
  limitPrice: "71000.5000",
  ...changes,
})

describe("parsePositiveDecimal — 입력 칸 문자열 → 10진 문자열(사용자가 쓴 값을 바꾸지 않는 엄격한 형식)", () => {
  it.each([
    ["10", "10"],
    ["0.5", "0.5"],
    ["71000.5000", "71000.5000"],
    ["  7  ", "7"],
    ["007", "7"],
    ["0.00000001", "0.00000001"],
  ])("%s → %s", (text, expected) => {
    expect(parsePositiveDecimal(text)).toBe(expected)
  })

  it.each(["", " ", "0", "0.0", "-1", "+1", "1e3", "1,000", "abc", ".5", "5.", "1 0", "NaN"])(
    "%j 는 거부한다(null)",
    (text) => {
      expect(parsePositiveDecimal(text)).toBeNull()
    }
  )
})

describe("validateDraft — 서버가 거절할 값을 제출 전에 막는다", () => {
  it("올바른 지정가 주문은 오류가 없다", () => {
    expect(validateDraft(draft({ orderType: "LIMIT" }), true)).toEqual({})
  })

  it("수량이 비었거나 0 이하이면 수량 오류", () => {
    expect(validateDraft(draft({ quantity: "" }), true).quantity).toBe("0보다 큰 수량을 입력하세요")
    expect(validateDraft(draft({ quantity: "0" }), true).quantity).toBe("0보다 큰 수량을 입력하세요")
  })

  it("지정가인데 가격이 비었거나 0 이하이면 가격 오류", () => {
    expect(validateDraft(draft({ orderType: "LIMIT", limitPrice: "" }), true).limitPrice).toBe(
      "0보다 큰 가격을 입력하세요"
    )
    expect(validateDraft(draft({ orderType: "LIMIT", limitPrice: "0" }), true).limitPrice).toBe(
      "0보다 큰 가격을 입력하세요"
    )
  })

  it("시장가는 가격을 보지 않는다", () => {
    expect(validateDraft(draft({ orderType: "MARKET", limitPrice: "" }), true)).toEqual({})
  })

  it("현재가가 없으면 시장가를 막는다(EDGE-06), 지정가는 그대로", () => {
    expect(validateDraft(draft({ orderType: "MARKET" }), false).orderType).toBe(
      "현재가가 없어 시장가 주문을 낼 수 없습니다"
    )
    expect(validateDraft(draft({ orderType: "LIMIT" }), false)).toEqual({})
  })
})

describe("buildOrderRequest — 서버로 보낼 요청", () => {
  const selection = { ticker: "005930", marketType: "KOSPI" } as const

  it("수량·가격을 정규화한 10진 문자열로, 멱등키와 함께 만든다", () => {
    expect(buildOrderRequest(draft({ orderType: "LIMIT", orderSide: "SELL" }), selection, "key-1")).toEqual({
      ticker: "005930",
      marketType: "KOSPI",
      orderType: "LIMIT",
      orderSide: "SELL",
      orderCondition: "DAY",
      quantity: "10",
      limitPrice: "71000.5000",
      idempotencyKey: "key-1",
    })
  })

  it("시장가는 limitPrice 가 null", () => {
    expect(buildOrderRequest(draft({ orderType: "MARKET" }), selection, "key-1").limitPrice).toBeNull()
  })

  it("검증을 거치지 않은 값이 들어오면 던진다(내부 불변식 위반)", () => {
    expect(() => buildOrderRequest(draft({ quantity: "" }), selection, "key-1")).toThrow()
  })
})

describe("payloadSignature — 같은 주문 내용이면 같고, 멱등키는 포함하지 않는다", () => {
  const selection = { ticker: "005930", marketType: "KOSPI" } as const
  const request = (changes: Partial<OrderDraft> = {}, key = "key-1") =>
    buildOrderRequest(draft({ orderType: "LIMIT", ...changes }), selection, key)

  it("키만 다른 같은 내용은 같은 서명", () => {
    expect(payloadSignature(request({}, "a"))).toBe(payloadSignature(request({}, "b")))
  })

  it.each([
    ["수량", { quantity: "11" }],
    ["가격", { limitPrice: "71001" }],
    ["구분", { orderSide: "SELL" as const }],
    ["유형", { orderType: "MARKET" as const }],
    ["조건", { orderCondition: "GTC" as const }],
  ])("%s 이 다르면 다른 서명", (_label, changes) => {
    expect(payloadSignature(request(changes))).not.toBe(payloadSignature(request()))
  })
})

describe("자릿수 상한(L9) — 수량 소수 8자리·지정가 소수 4자리(서버 열 scale 에 맞춤)", () => {
  const selection = { ticker: "005930", marketType: "KOSPI" } as const

  it.each(["0.00000001", "1.12345678", "10", "0.5"])("수량 %s 는 통과한다(국내 소수 수량도 그대로 받음)", (quantity) => {
    expect(validateDraft(draft({ quantity }), true).quantity).toBeUndefined()
  })

  it.each(["1.123456789", "0.000000001", "5.000000000"])("수량 %s 는 소수 8자리 초과라 입력 오류", (quantity) => {
    expect(validateDraft(draft({ quantity }), true).quantity).toBe("수량은 소수 8자리까지 입력할 수 있습니다")
  })

  it.each(["71000", "71000.1234", "0.0001"])("지정가 %s 는 통과한다", (limitPrice) => {
    expect(validateDraft(draft({ orderType: "LIMIT", limitPrice }), true).limitPrice).toBeUndefined()
  })

  it.each(["71000.12345", "0.00001", "1.00000"])("지정가 %s 는 소수 4자리 초과라 입력 오류", (limitPrice) => {
    expect(validateDraft(draft({ orderType: "LIMIT", limitPrice }), true).limitPrice).toBe(
      "가격은 소수 4자리까지 입력할 수 있습니다"
    )
  })

  it("시장가는 가격 칸을 보지 않아 가격 자릿수 오류가 없다", () => {
    expect(validateDraft(draft({ orderType: "MARKET", limitPrice: "1.123456" }), true).limitPrice).toBeUndefined()
  })

  it("검증을 건너뛰고 주문 내용을 만들어도 자릿수를 넘으면 만들지 않는다(이중 안전장치)", () => {
    expect(() => buildOrderContent(draft({ quantity: "1.123456789" }), selection)).toThrow()
    expect(() => buildOrderContent(draft({ limitPrice: "1.12345" }), selection)).toThrow()
  })
})
