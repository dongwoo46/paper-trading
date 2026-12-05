import { describe, expect, it } from "vitest"

import { requireDecimal } from "@/shared/lib/decimal"
import type { Order } from "@/shared/api/orders"

import {
  EMPTY_FILTER,
  filterBySide,
  pageOf,
  PAGE_SIZE,
  periodError,
  toOrderListFilter,
} from "./order-history-filter"

// devkit:test-change step-5 리뷰 P04 기간 기댓값을 KST 값 글자로 못박음(실행 기계 시간대에 기대던 것을 강화, 시험 시간대는 src/test/global-timezone.ts 에서 고정)
const order = (orderId: number, orderSide: Order["orderSide"]): Order => ({
  orderId,
  ticker: "005930",
  marketType: "KOSPI",
  orderType: "LIMIT",
  orderSide,
  orderCondition: "DAY",
  orderStatus: "PENDING",
  quantity: requireDecimal("1"),
  filledQuantity: requireDecimal("0"),
  limitPrice: null,
  avgFilledPrice: null,
  fee: requireDecimal("0"),
  createdAt: "2026-11-15T01:02:03Z",
})

describe("toOrderListFilter — 화면 필터 값 → 요청 파라미터(v3 §7-1)", () => {
  it("아무것도 정하지 않으면 빈 필터", () => {
    expect(toOrderListFilter(EMPTY_FILTER)).toEqual({})
  })

  it("시작일은 현지 그날 0시, 종료일은 현지 그날 끝(23:59:59.999)의 ISO 시각이다(서버는 createdAt <= createdTo)", () => {
    const filter = toOrderListFilter({ ...EMPTY_FILTER, fromDate: "2026-11-01", toDate: "2026-11-15" })

    // 시험 시간대가 Asia/Seoul 로 고정(src/test/global-timezone.ts)이라 KST 값을 글자로 못박음, 날짜만 쓴 `new Date("2026-11-01")`(UTC 해석)이면 어긋남
    expect(filter.createdFrom).toBe("2026-10-31T15:00:00.000Z")
    expect(filter.createdTo).toBe("2026-11-15T14:59:59.999Z")
  })

  it("종목은 앞뒤 공백을 지우고 대문자로 보낸다(서버가 대문자로 저장, OrderController.kt)", () => {
    expect(toOrderListFilter({ ...EMPTY_FILTER, ticker: " aapl " }).ticker).toBe("AAPL")
  })

  it("상태는 정한 값 그대로, 비어 있으면 보내지 않는다", () => {
    expect(toOrderListFilter({ ...EMPTY_FILTER, status: "FILLED" }).status).toBe("FILLED")
    expect(toOrderListFilter(EMPTY_FILTER)).not.toHaveProperty("status")
  })

  it("공백뿐인 종목은 보내지 않는다", () => {
    expect(toOrderListFilter({ ...EMPTY_FILTER, ticker: "   " })).toEqual({})
  })
})

describe("periodError — 시작일이 종료일보다 늦으면 요청하지 않는다(서버는 오류)", () => {
  it("시작일 > 종료일 이면 안내 문구", () => {
    expect(periodError({ ...EMPTY_FILTER, fromDate: "2026-11-15", toDate: "2026-11-01" })).toBe(
      "시작일이 종료일보다 늦을 수 없습니다"
    )
  })

  it.each([
    ["같은 날", "2026-11-15", "2026-11-15"],
    ["시작일만", "2026-11-15", ""],
    ["종료일만", "", "2026-11-01"],
    ["둘 다 없음", "", ""],
  ])("%s 이면 오류 없음", (_name, fromDate, toDate) => {
    expect(periodError({ ...EMPTY_FILTER, fromDate, toDate })).toBeNull()
  })
})

describe("periodError — 날짜 칸은 «YYYY-MM-DD» 꼴의 실제 날짜여야 한다(5자리 연도는 시각 변환이 예외를 던져 «조회» 가 무반응이 됨)", () => {
  it.each([
    ["5자리 연도", "20261-11-01"],
    ["달 13", "2026-13-01"],
    ["없는 날(2월 30일)", "2026-02-30"],
    ["두 자리 연도", "26-11-01"],
    ["글자", "abcd-ef-gh"],
  ])("시작일이 %s 이면 안내 문구", (_name, fromDate) => {
    expect(periodError({ ...EMPTY_FILTER, fromDate })).toBe("시작일은 YYYY-MM-DD 형식의 실제 날짜여야 합니다")
  })

  it("종료일이 잘못돼도 안내 문구(종료일 이름으로)", () => {
    expect(periodError({ ...EMPTY_FILTER, fromDate: "2026-11-01", toDate: "20261-11-01" })).toBe(
      "종료일은 YYYY-MM-DD 형식의 실제 날짜여야 합니다"
    )
  })

  it("윤일(2024-02-29)과 9999-12-31 은 유효하다", () => {
    expect(periodError({ ...EMPTY_FILTER, fromDate: "2024-02-29", toDate: "9999-12-31" })).toBeNull()
  })
})

describe("filterBySide — 구분은 받은 목록을 화면에서 거른다(요청 파라미터 없음)", () => {
  const orders = [order(1, "BUY"), order(2, "SELL"), order(3, "BUY")]

  it("전체는 그대로", () => {
    expect(filterBySide(orders, "ALL")).toEqual(orders)
  })

  it("매수·매도만 남긴다", () => {
    expect(filterBySide(orders, "BUY").map((item) => item.orderId)).toEqual([1, 3])
    expect(filterBySide(orders, "SELL").map((item) => item.orderId)).toEqual([2])
  })
})

describe("pageOf — 20건씩 화면 페이지(서버 페이징 없음)", () => {
  const rows = Array.from({ length: 45 }, (_, index) => index + 1)

  it("페이지 크기는 20", () => {
    expect(PAGE_SIZE).toBe(20)
  })

  it("1페이지는 앞 20건, 마지막 페이지는 나머지", () => {
    expect(pageOf(rows, 1)).toMatchObject({ items: rows.slice(0, 20), page: 1, pageCount: 3, total: 45 })
    expect(pageOf(rows, 3)).toMatchObject({ items: rows.slice(40), page: 3, pageCount: 3 })
  })

  it("딱 나누어떨어지면 페이지가 하나 더 생기지 않는다", () => {
    expect(pageOf(rows.slice(0, 40), 2)).toMatchObject({ pageCount: 2, items: rows.slice(20, 40) })
  })

  it("행이 없으면 1페이지·빈 목록", () => {
    expect(pageOf([], 1)).toMatchObject({ items: [], page: 1, pageCount: 1, total: 0 })
  })

  it("범위 밖 페이지는 가까운 쪽 끝으로 맞춘다", () => {
    expect(pageOf(rows, 9).page).toBe(3)
    expect(pageOf(rows, 0).page).toBe(1)
  })
})
