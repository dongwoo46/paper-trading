import { afterEach, describe, expect, it, vi } from "vitest"

import { requireDecimal } from "@/shared/lib/decimal"
import { executionItem, listBody, orderItem } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { ApiError, networkApiError, normalizeApiError } from "./error"
import {
  cancelOrder,
  fetchOpenOrders,
  fetchOrderExecutions,
  fetchOrders,
  isDefiniteRejection,
  ORDER_REQUEST_TIMEOUT_MS,
  placeOrder,
  type PlaceOrderRequest,
} from "./orders"

afterEach(() => {
  vi.unstubAllGlobals()
})

const ROUTE = "/api/v1/accounts/1/orders"

const REQUEST: PlaceOrderRequest = {
  ticker: "005930",
  marketType: "KOSPI",
  orderType: "LIMIT",
  orderSide: "BUY",
  orderCondition: "DAY",
  quantity: requireDecimal("10"),
  limitPrice: requireDecimal("71000.5000"),
  idempotencyKey: "key-1",
}

describe("fetchOpenOrders — GET …/orders?status=PENDING|PARTIAL", () => {
  it("미체결(PENDING·PARTIAL)을 상태별로 한 번씩 요청해 합친다", async () => {
    const fetchMock = stubFetchRoutes({
      [ROUTE]: (url) =>
        jsonResponse(
          url.includes("status=PENDING")
            ? listBody(orderItem({ orderId: "7" }))
            : listBody(orderItem({ orderId: "9", orderStatus: '"PARTIAL"', filledQuantity: "4.5" }))
        ),
    })

    const orders = await fetchOpenOrders(1)

    expect(fetchMock.mock.calls.map(([url]) => String(url)).sort()).toEqual([
      `${ROUTE}?status=PARTIAL`,
      `${ROUTE}?status=PENDING`,
    ])
    expect(orders.map((order) => order.orderId)).toEqual([9, 7])
  })

  it("수량·체결수량·지정가를 숫자 토큰 원문 그대로 문자열로 받는다", async () => {
    stubFetchRoutes({
      [ROUTE]: (url) =>
        jsonResponse(
          url.includes("PENDING")
            ? listBody(orderItem({ quantity: "10.0000", limitPrice: "1E-8", fee: "0.0100" }))
            : "[]"
        ),
    })

    const [order] = await fetchOpenOrders(1)

    expect(order).toEqual({
      orderId: 7,
      ticker: "005930",
      marketType: "KOSPI",
      orderType: "LIMIT",
      orderSide: "BUY",
      orderCondition: "DAY",
      orderStatus: "PENDING",
      quantity: "10.0000",
      filledQuantity: "0",
      limitPrice: "0.00000001",
      avgFilledPrice: null,
      fee: "0.0100",
      createdAt: "2026-11-15T01:02:03Z",
    })
  })

  it("시장가 주문의 지정가 null 을 null 로 둔다", async () => {
    stubFetchRoutes({
      [ROUTE]: (url) =>
        jsonResponse(
          url.includes("PENDING")
            ? listBody(orderItem({ orderType: '"MARKET"', limitPrice: "null" }))
            : "[]"
        ),
    })

    expect((await fetchOpenOrders(1))[0].limitPrice).toBeNull()
  })

  it("한쪽 요청이 실패하면 전체를 실패로 본다(반쪽 목록을 정상처럼 보이지 않음)", async () => {
    stubFetchRoutes({
      [ROUTE]: (url) =>
        url.includes("PARTIAL")
          ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
          : jsonResponse("[]"),
    })

    await expect(fetchOpenOrders(1)).rejects.toBeInstanceOf(ApiError)
  })

  it("모르는 주문 상태는 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      [ROUTE]: (url) =>
        jsonResponse(
          url.includes("PENDING") ? listBody(orderItem({ orderStatus: '"EXPIRED"' })) : "[]"
        ),
    })

    await expect(fetchOpenOrders(1)).rejects.toBeInstanceOf(ApiError)
  })
})

describe("placeOrder — POST …/orders", () => {
  it("멱등키와 수량·가격을 문자열 그대로 본문에 싣는다", async () => {
    const fetchMock = stubFetchRoutes({
      [ROUTE]: () => jsonResponse(orderItem({ orderId: "21" }), 201),
    })

    const order = await placeOrder(1, REQUEST)

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe(ROUTE)
    expect(init?.method).toBe("POST")
    expect(JSON.parse(String(init?.body))).toEqual({
      ticker: "005930",
      marketType: "KOSPI",
      orderType: "LIMIT",
      orderSide: "BUY",
      orderCondition: "DAY",
      quantity: "10",
      limitPrice: "71000.5000",
      idempotencyKey: "key-1",
    })
    expect(order.orderId).toBe(21)
  })

  it("시장가는 limitPrice 를 보내지 않는다", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: () => jsonResponse(orderItem(), 201) })

    await placeOrder(1, { ...REQUEST, orderType: "MARKET", limitPrice: null })

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).not.toHaveProperty("limitPrice")
  })

  it("서버 거절은 ApiError 로 올린다", async () => {
    stubFetchRoutes({
      [ROUTE]: () => jsonResponse('{"status":400,"code":"INVALID","message":"수량 오류"}', 400),
    })

    await expect(placeOrder(1, REQUEST)).rejects.toMatchObject({ status: 400 })
  })
})

describe("cancelOrder — DELETE …/orders/{id}", () => {
  it("DELETE 한 건을 보내고 빈 본문(204)을 정상으로 본다", async () => {
    const fetchMock = stubFetchRoutes({
      [`${ROUTE}/7`]: () => jsonResponse("", 204),
    })

    await expect(cancelOrder(1, 7)).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1]?.method).toBe("DELETE")
  })

  it("서버 거절은 ApiError 로 올린다", async () => {
    stubFetchRoutes({
      [`${ROUTE}/7`]: () => jsonResponse('{"status":409,"code":"X","message":"이미 체결"}', 409),
    })

    await expect(cancelOrder(1, 7)).rejects.toMatchObject({ status: 409 })
  })
})

describe("isDefiniteRejection — 주문 접수 여부를 아는 실패인가(L1)", () => {
  it.each([400, 401, 403, 404, 409, 422])("HTTP %i 는 서버가 받지 않은 명확한 거절이다", (status) => {
    expect(isDefiniteRejection(normalizeApiError(status, null))).toBe(true)
  })

  it.each([408, 429, 500, 502, 503, 504])("HTTP %i 는 접수 여부를 모른다", (status) => {
    expect(isDefiniteRejection(normalizeApiError(status, null))).toBe(false)
  })

  it("연결 실패·응답 해독 실패·알 수 없는 예외는 접수 여부를 모른다", () => {
    const decodeFailure = new ApiError({
      kind: "decode",
      status: 201,
      code: null,
      service: "unknown",
      userMessage: "x",
      rawMessage: null,
    })

    expect(isDefiniteRejection(networkApiError())).toBe(false)
    expect(isDefiniteRejection(decodeFailure)).toBe(false)
    expect(isDefiniteRejection(new Error("boom"))).toBe(false)
  })
})

describe("placeOrder — 제한 시간", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("제한 시간 안에 응답이 없으면 network 오류로 끝나 접수 여부 모름으로 분류된다", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", () => new Promise<never>(() => undefined))

    const pending = placeOrder(1, REQUEST).catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(ORDER_REQUEST_TIMEOUT_MS)

    const error = await pending
    expect(error).toMatchObject({ kind: "network" })
    expect(isDefiniteRejection(error)).toBe(false)
  })
})

describe("fetchOrders — GET …/orders 필터(v3 §7-1, OrderController.kt:57-73)", () => {
  it("필터가 없으면 쿼리 없이 한 번 요청하고 최신 주문이 위에 온다", async () => {
    const fetchMock = stubFetchRoutes({
      [ROUTE]: listBody(orderItem({ orderId: "7" }), orderItem({ orderId: "9" })),
    })

    const orders = await fetchOrders(1, {})

    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([ROUTE])
    expect(orders.map((order) => order.orderId)).toEqual([9, 7])
  })

  it("종목·상태·기간(createdFrom·createdTo)을 서버 파라미터 이름 그대로 보낸다", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: "[]" })

    await fetchOrders(1, {
      ticker: "005930",
      status: "FILLED",
      createdFrom: "2026-11-01T00:00:00.000Z",
      createdTo: "2026-11-15T14:59:59.999Z",
    })

    const url = new URL(String(fetchMock.mock.calls[0][0]), "http://host")
    expect(url.pathname).toBe(ROUTE)
    expect(Object.fromEntries(url.searchParams)).toEqual({
      ticker: "005930",
      status: "FILLED",
      createdFrom: "2026-11-01T00:00:00.000Z",
      createdTo: "2026-11-15T14:59:59.999Z",
    })
  })

  it("정하지 않은 필터는 쿼리에 싣지 않는다", async () => {
    const fetchMock = stubFetchRoutes({ [ROUTE]: "[]" })

    await fetchOrders(1, { status: "PARTIAL" })

    expect(String(fetchMock.mock.calls[0][0])).toBe(`${ROUTE}?status=PARTIAL`)
  })

  it("금액·수량을 숫자 토큰 원문 그대로 받는다", async () => {
    stubFetchRoutes({
      [ROUTE]: listBody(orderItem({ quantity: "12345678901234567890.12", fee: "1E-8" })),
    })

    const [order] = await fetchOrders(1, {})

    expect(order.quantity).toBe("12345678901234567890.12")
    expect(order.fee).toBe("0.00000001")
  })

  it("서버 오류는 ApiError 로 올린다", async () => {
    stubFetchRoutes({ [ROUTE]: () => jsonResponse("{}", 500) })

    await expect(fetchOrders(1, {})).rejects.toBeInstanceOf(ApiError)
  })
})

describe("fetchOrderExecutions — GET …/orders/{id}/executions(OrderResponse.kt:65-71)", () => {
  it("주문 한 건의 체결 목록을 숫자 토큰 원문 그대로 받는다", async () => {
    const fetchMock = stubFetchRoutes({
      [`${ROUTE}/7/executions`]: listBody(
        executionItem(),
        executionItem({ executionId: "32", executedQuantity: "1E-8", fee: "0" })
      ),
    })

    const executions = await fetchOrderExecutions(1, 7)

    expect(String(fetchMock.mock.calls[0][0])).toBe(`${ROUTE}/7/executions`)
    expect(executions).toEqual([
      {
        executionId: 31,
        executedQuantity: "4.5",
        executedPrice: "71000.5000",
        fee: "12.5",
        executedAt: "2026-11-15T01:03:04Z",
      },
      {
        executionId: 32,
        executedQuantity: "0.00000001",
        executedPrice: "71000.5000",
        fee: "0",
        executedAt: "2026-11-15T01:03:04Z",
      },
    ])
  })

  it("체결이 없으면 빈 배열이다", async () => {
    stubFetchRoutes({ [`${ROUTE}/7/executions`]: "[]" })

    await expect(fetchOrderExecutions(1, 7)).resolves.toEqual([])
  })

  it("체결 한 건의 필드가 빠지면 응답 형식 오류다", async () => {
    stubFetchRoutes({ [`${ROUTE}/7/executions`]: '[{"executionId":31}]' })

    await expect(fetchOrderExecutions(1, 7)).rejects.toMatchObject({ kind: "decode" })
  })
})
