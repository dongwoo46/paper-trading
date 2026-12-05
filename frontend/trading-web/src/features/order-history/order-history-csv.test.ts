import { describe, expect, it } from "vitest"

import type { Order } from "@/shared/api/orders"
import { requireDecimal } from "@/shared/lib/decimal"

import { buildOrderHistoryCsv, ORDER_HISTORY_COLUMNS } from "./order-history-csv"

const order = (overrides: Partial<Order> = {}): Order => ({
  orderId: 7,
  ticker: "005930",
  marketType: "KOSPI",
  orderType: "LIMIT",
  orderSide: "BUY",
  orderCondition: "DAY",
  orderStatus: "PARTIAL",
  quantity: requireDecimal("12345678901234567890.12"),
  filledQuantity: requireDecimal("1E-8"),
  limitPrice: requireDecimal("71000.5000"),
  avgFilledPrice: null,
  fee: requireDecimal("0.0100"),
  createdAt: "2026-11-15T01:02:03Z",
  ...overrides,
})

const HEADERS = [
  "주문번호",
  "주문시각",
  "종목",
  "구분",
  "유형",
  "조건",
  "주문수량",
  "체결수량",
  "지정가",
  "평균체결가",
  "수수료",
  "상태",
]

describe("ORDER_HISTORY_COLUMNS — 표 열 머리 12개(v2 §6-3 에서 출처·전략명·사유 뺌)", () => {
  it("열 머리와 정렬이 정의와 같다(RULE-08: 숫자 오른쪽·텍스트 왼쪽·배지 가운데)", () => {
    expect(ORDER_HISTORY_COLUMNS.map((column) => column.header)).toEqual(HEADERS)
    expect(ORDER_HISTORY_COLUMNS.map((column) => column.align)).toEqual([
      "left", "left", "left", "center", "center", "center",
      "right", "right", "right", "right", "right", "center",
    ])
  })
})

describe("buildOrderHistoryCsv — 내려받는 내용(AS-08, 받은 문자열 그대로)", () => {
  it("열 머리는 표 열 머리와 같고, 값은 디코더가 넘긴 문자열 그대로다(반올림·지수·자리 구분 없음)", () => {
    const csv = buildOrderHistoryCsv([order()])

    expect(csv).toBe(
      `${HEADERS.join(",")}\r\n` +
        "7,2026-11-15T01:02:03Z,005930,BUY,LIMIT,DAY," +
        "12345678901234567890.12,0.00000001,71000.5000,,0.0100,PARTIAL\r\n"
    )
  })

  it("값이 없는 지정가·평균체결가는 빈 칸이다", () => {
    const [, row] = buildOrderHistoryCsv([order({ limitPrice: null, avgFilledPrice: null })]).split("\r\n")

    expect(row.split(",").slice(8, 10)).toEqual(["", ""])
  })

  it("종목 칸이 수식처럼 시작하면 앞에 작은따옴표를 붙이고, 숫자 칸은 그대로 둔다", () => {
    const [, row] = buildOrderHistoryCsv([order({ ticker: "=1+1", fee: requireDecimal("-1") })]).split("\r\n")

    const cells = row.split(",")
    expect(cells[2]).toBe("'=1+1")
    expect(cells[10]).toBe("-1")
  })

  it("행 순서는 받은 목록 그대로, 행이 없으면 열 머리만", () => {
    const csv = buildOrderHistoryCsv([order({ orderId: 9 }), order({ orderId: 7 })])

    expect(csv.split("\r\n").slice(1, 3).map((line) => line.split(",")[0])).toEqual(["9", "7"])
    expect(buildOrderHistoryCsv([])).toBe(`${HEADERS.join(",")}\r\n`)
  })
})
