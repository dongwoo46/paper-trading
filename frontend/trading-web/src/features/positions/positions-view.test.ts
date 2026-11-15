import { describe, expect, it } from "vitest"

import type { Position } from "@/shared/api/positions"
import { requireDecimal } from "@/shared/lib/decimal"
import { asRateFraction } from "@/shared/lib/rate"

import {
  DEFAULT_SORT,
  filterPositions,
  nextSort,
  sortPositions,
  type PositionFilter,
} from "./positions-view"

const dec = requireDecimal

function make(ticker: string, overrides: Partial<Position> = {}): Position {
  return {
    ticker,
    marketType: "KOSPI",
    quantity: dec("10"),
    orderableQuantity: dec("10"),
    lockedQuantity: dec("0"),
    avgBuyPrice: dec("1000"),
    currentPrice: dec("1100"),
    evaluationAmount: dec("11000"),
    unrealizedPnl: dec("1000"),
    returnRate: asRateFraction(dec("0.1")),
    priceSource: "REDIS_LIVE",
    priceUpdatedAt: null,
    ...overrides,
  }
}

const tickers = (positions: readonly Position[]) => positions.map((position) => position.ticker)

describe("sortPositions — 열 정렬(소수 문자열 비교, 부동소수 없음)", () => {
  const a = make("A", { evaluationAmount: dec("900"), quantity: dec("0.00000002") })
  const b = make("B", { evaluationAmount: dec("12345678901234567890.5"), quantity: dec("0.00000010") })
  const c = make("C", { evaluationAmount: null, currentPrice: null, unrealizedPnl: null, returnRate: null })
  const d = make("D", { evaluationAmount: dec("900.1"), quantity: dec("2") })

  it("기본은 평가금액 내림차순이고 값이 없는 행은 맨 아래", () => {
    expect(DEFAULT_SORT).toEqual({ key: "evaluationAmount", direction: "desc" })

    expect(tickers(sortPositions([a, b, c, d], DEFAULT_SORT))).toEqual(["B", "D", "A", "C"])
  })

  it("오름차순에서도 값이 없는 행은 맨 아래에 둔다", () => {
    expect(tickers(sortPositions([c, a, b, d], { key: "evaluationAmount", direction: "asc" }))).toEqual([
      "A",
      "D",
      "B",
      "C",
    ])
  })

  it("수량은 20자리·1E-8 같은 값도 정확히 비교한다", () => {
    expect(tickers(sortPositions([d, b, a], { key: "quantity", direction: "asc" }))).toEqual(["A", "B", "D"])
  })

  it("종목·시장은 글자 순으로 정렬하고 같으면 종목 코드 순", () => {
    const nasdaq = make("AAPL", { marketType: "NASDAQ" })
    const kosdaq = make("035720", { marketType: "KOSDAQ" })
    const kospi = make("005930")

    expect(tickers(sortPositions([nasdaq, kospi, kosdaq], { key: "marketType", direction: "asc" }))).toEqual([
      "035720",
      "005930",
      "AAPL",
    ])
    expect(tickers(sortPositions([nasdaq, kospi, kosdaq], { key: "ticker", direction: "desc" }))).toEqual([
      "AAPL",
      "035720",
      "005930",
    ])
  })

  it("원본 배열을 바꾸지 않는다", () => {
    const input = [a, b]

    sortPositions(input, DEFAULT_SORT)

    expect(tickers(input)).toEqual(["A", "B"])
  })
})

describe("nextSort — 열 머리 클릭", () => {
  it("같은 열을 다시 누르면 방향이 바뀌고, 다른 열을 누르면 그 열의 오름차순", () => {
    expect(nextSort(DEFAULT_SORT, "evaluationAmount")).toEqual({ key: "evaluationAmount", direction: "asc" })
    expect(nextSort({ key: "evaluationAmount", direction: "asc" }, "evaluationAmount")).toEqual({
      key: "evaluationAmount",
      direction: "desc",
    })
    expect(nextSort(DEFAULT_SORT, "quantity")).toEqual({ key: "quantity", direction: "asc" })
  })
})

describe("filterPositions — 종목명·코드 검색, 시장 선택", () => {
  const samsung = make("005930")
  const kakao = make("035720", { marketType: "KOSDAQ" })
  const apple = make("AAPL", { marketType: "NASDAQ" })
  const names = new Map([
    ["005930", "삼성전자"],
    ["035720", "카카오"],
  ])
  const all = [samsung, kakao, apple]
  const filter = (overrides: Partial<PositionFilter>): PositionFilter => ({ text: "", market: "ALL", ...overrides })

  it("조건이 없으면 전부", () => {
    expect(tickers(filterPositions(all, names, filter({})))).toEqual(["005930", "035720", "AAPL"])
  })

  it("검색어는 앞뒤 공백을 빼고 종목명 또는 코드의 일부와 대소문자 구분 없이 맞춘다", () => {
    expect(tickers(filterPositions(all, names, filter({ text: " 삼성 " })))).toEqual(["005930"])
    expect(tickers(filterPositions(all, names, filter({ text: "aap" })))).toEqual(["AAPL"])
    expect(tickers(filterPositions(all, names, filter({ text: "0359" })))).toEqual([])
    expect(tickers(filterPositions(all, names, filter({ text: "35720" })))).toEqual(["035720"])
  })

  it("시장 선택과 검색어는 함께 적용된다", () => {
    expect(tickers(filterPositions(all, names, filter({ market: "KOSDAQ" })))).toEqual(["035720"])
    expect(tickers(filterPositions(all, names, filter({ market: "KOSDAQ", text: "삼성" })))).toEqual([])
  })
})
