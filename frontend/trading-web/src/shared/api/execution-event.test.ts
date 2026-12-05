import { describe, expect, it } from "vitest"

import { EXECUTION_EVENT_DATA } from "@/test/fixtures/backend-responses"

import { decodeExecutionEvent } from "./execution-event"

describe("decodeExecutionEvent — 체결 SSE 이벤트", () => {
  it("문자열 금액·수량을 원문 그대로(지수 표기는 평문화) 돌려준다", () => {
    expect(decodeExecutionEvent(EXECUTION_EVENT_DATA)).toEqual({
      executionId: 10,
      orderId: 7,
      ticker: "005930",
      tickerName: null,
      side: "BUY",
      quantity: "10",
      price: "71000.5000",
      fee: "0.00000001",
      currency: "KRW",
      executedAt: "2026-11-15T01:02:03Z",
    })
  })

  it("종목명이 있으면 그대로 둔다", () => {
    const data = EXECUTION_EVENT_DATA.replace(
      '"tickerName":null',
      '"tickerName":"삼성전자"'
    )
    expect(decodeExecutionEvent(data).tickerName).toBe("삼성전자")
  })

  it("매수·매도 밖의 값은 거부한다", () => {
    const data = EXECUTION_EVENT_DATA.replace('"BUY"', '"HOLD"')
    expect(() => decodeExecutionEvent(data)).toThrow()
  })

  it("JSON 이 아니거나 필드가 없으면 거부한다", () => {
    expect(() => decodeExecutionEvent("connected")).toThrow()
    expect(() => decodeExecutionEvent('{"executionId":1}')).toThrow()
  })

  it("금액이 JSON 숫자 토큰이어도 같은 결과다", () => {
    const data = EXECUTION_EVENT_DATA.replace('"price":"71000.5000"', '"price":71000.5000')
    expect(decodeExecutionEvent(data).price).toBe("71000.5000")
  })
})
