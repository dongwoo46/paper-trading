import { describe, expect, it } from "vitest"

import {
  accountLedgerKeys,
  EXECUTION_INVALIDATION_ROOTS,
  queryKeys,
  SHELL_QUERY_ROOTS,
} from "./query-keys"

describe("queryKeys — 계좌별 키는 accountId 를 포함한다(EDGE-03)", () => {
  it.each([
    ["orders", queryKeys.orders],
    ["openOrders", queryKeys.openOrders],
    ["positions", queryKeys.positions],
    ["accountDetail", queryKeys.accountDetail],
    ["dailyBalances", queryKeys.dailyBalances],
    ["kisBalance", queryKeys.kisBalance],
  ])("%s 는 계좌마다 다른 키다", (_name, keyFor) => {
    expect(keyFor(1)).not.toEqual(keyFor(2))
    expect(keyFor(1)).toContain(1)
  })

  it("시세 키는 종목 기준이다", () => {
    expect(queryKeys.currentPrice("005930")).not.toEqual(queryKeys.currentPrice("000660"))
  })
})

describe("무효화 키", () => {
  const startsWith = (key: readonly unknown[], root: readonly unknown[]) =>
    root.every((part, index) => key[index] === part)

  it("미체결 키는 «orders» 로 시작해 체결·주문 성공의 주문 무효화에 함께 걸린다", () => {
    expect(startsWith(queryKeys.openOrders(7), ["orders"])).toBe(true)
    expect(startsWith(queryKeys.openOrders(7), queryKeys.orders(7))).toBe(true)
  })

  it("체결 수신은 주문·포지션·계좌 상세를 계좌 구분 없이 무효화한다(이벤트에 계좌 ID 없음)", () => {
    expect(EXECUTION_INVALIDATION_ROOTS).toEqual([["orders"], ["positions"], ["account-detail"], ["account-cards"]])
    expect(startsWith(queryKeys.positions(3), EXECUTION_INVALIDATION_ROOTS[1])).toBe(true)
    expect(startsWith(queryKeys.accountDetail(3), EXECUTION_INVALIDATION_ROOTS[2])).toBe(true)
    expect(startsWith(queryKeys.accountCards, EXECUTION_INVALIDATION_ROOTS[3])).toBe(true)
  })

  it("주문 생성·취소는 그 계좌의 주문·포지션·계좌 상세와 계좌 카드 목록(예수금 표시)만 무효화한다", () => {
    expect(accountLedgerKeys(5)).toEqual([
      queryKeys.orders(5),
      queryKeys.positions(5),
      queryKeys.accountDetail(5),
      queryKeys.accountCards,
    ])
  })

  it("셸 자체 쿼리 키 앞부분은 화면 데이터 키와 겹치지 않는다(데이터 기준 시각 계산)", () => {
    const screenRoots: unknown[] = [
      queryKeys.orders(1)[0],
      queryKeys.positions(1)[0],
      queryKeys.accountDetail(1)[0],
      queryKeys.accountCards[0],
      queryKeys.dailyBalances(1)[0],
      queryKeys.kisBalance(1)[0],
      queryKeys.currentPrice("005930")[0],
    ]
    expect(SHELL_QUERY_ROOTS.filter((root) => screenRoots.includes(root))).toEqual([])
  })
})
