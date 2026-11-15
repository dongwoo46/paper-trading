import { afterEach, describe, expect, it, vi } from "vitest"

import { requireDecimal } from "@/shared/lib/decimal"
import { listBody, orderItem } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { ApiError, networkApiError, normalizeApiError } from "./error"
import {
  cancelOrder,
  fetchOpenOrders,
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
