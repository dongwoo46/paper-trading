import { describe, expect, it } from "vitest"

import { readPreselectedSymbol } from "./preselected-symbol"

describe("readPreselectedSymbol — 포지션 행 «주문» 이 넘긴 종목을 방어적으로 읽는다", () => {
  it("종목·이름·시장이 맞으면 그대로 돌려준다", () => {
    expect(
      readPreselectedSymbol({ symbol: { ticker: "005930", name: "삼성전자", marketType: "KOSPI" } })
    ).toEqual({ ticker: "005930", name: "삼성전자", marketType: "KOSPI" })
  })

  it("이름이 없어도(해외 종목) 빈 문자열로 받는다", () => {
    expect(readPreselectedSymbol({ symbol: { ticker: "AAPL", marketType: "NASDAQ" } })).toEqual({
      ticker: "AAPL",
      name: "",
      marketType: "NASDAQ",
    })
  })

  it.each([
    ["상태 없음", null],
    ["상태가 문자열", "x"],
    ["symbol 없음", {}],
    ["종목 비어 있음", { symbol: { ticker: " ", name: "", marketType: "KOSPI" } }],
    ["종목이 문자열 아님", { symbol: { ticker: 5930, marketType: "KOSPI" } }],
    ["모르는 시장", { symbol: { ticker: "005930", marketType: "MARS" } }],
    ["시장 없음", { symbol: { ticker: "005930" } }],
  ])("%s 이면 null(아무것도 미리 정하지 않음)", (_label, state) => {
    expect(readPreselectedSymbol(state)).toBeNull()
  })
})
