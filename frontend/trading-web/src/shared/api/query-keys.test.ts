import { describe, expect, it } from "vitest"

import {
  accountLedgerKeys,
  EXECUTION_INVALIDATION_ROOTS,
  queryKeys,
  SHELL_QUERY_ROOTS,
  subscriptionInvalidationRoots,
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

  it("주문 이력 키는 계좌와 필터 값을 모두 포함한다(필터가 바뀌면 다른 응답)", () => {
    const base = queryKeys.orderHistory(1, { ticker: "005930" })

    expect(base).not.toEqual(queryKeys.orderHistory(2, { ticker: "005930" }))
    expect(base).not.toEqual(queryKeys.orderHistory(1, { ticker: "000660" }))
    expect(base).not.toEqual(queryKeys.orderHistory(1, {}))
    expect(base).toEqual(queryKeys.orderHistory(1, { ticker: "005930" }))
  })

  it("주문별 체결 키는 계좌와 주문번호를 포함한다", () => {
    expect(queryKeys.orderExecutions(1, 7)).not.toEqual(queryKeys.orderExecutions(2, 7))
    expect(queryKeys.orderExecutions(1, 7)).not.toEqual(queryKeys.orderExecutions(1, 8))
  })

  it("세금 요약 키는 계좌와 연도를 포함한다(연도 전환 중 옛 응답이 새 연도를 덮지 않음)", () => {
    expect(queryKeys.taxSummary(1, 2025)).not.toEqual(queryKeys.taxSummary(2, 2025))
    expect(queryKeys.taxSummary(1, 2025)).not.toEqual(queryKeys.taxSummary(1, 2024))
  })

  it("시세 키는 종목 기준이다", () => {
    expect(queryKeys.currentPrice("005930")).not.toEqual(queryKeys.currentPrice("000660"))
  })
})

describe("queryKeys — 수집·구독 관리 키(step 6)", () => {
  it("라우팅 상태는 모드마다 다른 키, 호가 수신 상태는 하나", () => {
    expect(queryKeys.routingStatus("paper")).not.toEqual(queryKeys.routingStatus("live"))
    expect(queryKeys.ingestHealth).toEqual(["orderbook-ingest-health"])
  })

  it("구독 목록·카탈로그 키는 소스(와 KIS 모드)별로 달라 소스 전환 중 옛 응답이 새 소스를 덮지 못한다", () => {
    expect(queryKeys.subscriptionList("upbit")).not.toEqual(queryKeys.subscriptionList("pykrx"))
    expect(queryKeys.subscriptionList("kis:paper")).not.toEqual(queryKeys.subscriptionList("kis:live"))
    expect(queryKeys.subscriptionCatalog("upbit", "BTC", "")).not.toEqual(queryKeys.subscriptionCatalog("upbit", "ETH", ""))
    expect(queryKeys.subscriptionCatalog("upbit", "BTC", "")).not.toEqual(queryKeys.subscriptionCatalog("pykrx", "BTC", ""))
  })

  it("카탈로그 키는 시장 필터도 포함한다(시장이 바뀌면 다른 응답)", () => {
    expect(queryKeys.subscriptionCatalog("kis:paper", "", "KOSPI")).not.toEqual(
      queryKeys.subscriptionCatalog("kis:paper", "", "")
    )
  })

  it("소스별 무효화 앞부분은 그 소스의 목록·카탈로그 키에만 걸린다", () => {
    const [listRoot, catalogRoot] = subscriptionInvalidationRoots("upbit")
    const startsWith = (key: readonly unknown[], root: readonly unknown[]) =>
      root.every((part, index) => key[index] === part)

    expect(startsWith(queryKeys.subscriptionList("upbit"), listRoot)).toBe(true)
    expect(startsWith(queryKeys.subscriptionCatalog("upbit", "BTC", "KRW"), catalogRoot)).toBe(true)
    expect(startsWith(queryKeys.subscriptionList("pykrx"), listRoot)).toBe(false)
    expect(startsWith(queryKeys.subscriptionCatalog("pykrx", "BTC", "KRW"), catalogRoot)).toBe(false)
  })
})

describe("무효화 키", () => {
  const startsWith = (key: readonly unknown[], root: readonly unknown[]) =>
    root.every((part, index) => key[index] === part)

  it("미체결 키는 «orders» 로 시작해 체결·주문 성공의 주문 무효화에 함께 걸린다", () => {
    expect(startsWith(queryKeys.openOrders(7), ["orders"])).toBe(true)
    expect(startsWith(queryKeys.openOrders(7), queryKeys.orders(7))).toBe(true)
  })

  it("주문 이력·주문별 체결 키도 «orders» 로 시작해 체결 수신 때 같이 다시 받는다", () => {
    expect(startsWith(queryKeys.orderHistory(7, {}), queryKeys.orders(7))).toBe(true)
    expect(startsWith(queryKeys.orderExecutions(7, 3), queryKeys.orders(7))).toBe(true)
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
