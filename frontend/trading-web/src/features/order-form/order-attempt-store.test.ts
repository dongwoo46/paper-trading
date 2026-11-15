import { QueryClient } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { queryKeys } from "@/shared/api/query-keys"
import { requireDecimal } from "@/shared/lib/decimal"
import { orderItem } from "@/test/fixtures/backend-responses"
import { jsonResponse, stubFetchRoutes, type FakeResponse, type RouteHandler } from "@/test/stub-fetch"

import type { OrderContent } from "./order-draft"
import {
  ORDER_NEEDS_CHECK_AFTER,
  ORDER_RETRY_DELAY_MS,
  orderAttemptStore,
  stopOrderAttempts,
} from "./order-attempt-store"

const ORDERS_ROUTE = "/api/v1/accounts/1/orders"

const CONTENT: OrderContent = {
  ticker: "005930",
  marketType: "KOSPI",
  orderType: "LIMIT",
  orderSide: "BUY",
  orderCondition: "DAY",
  quantity: requireDecimal("10"),
  limitPrice: requireDecimal("71000.5"),
}

const UNREADABLE = () => jsonResponse('{"orderId":"쓰레기"}', 201)
const CREATED = () => jsonResponse(orderItem({ orderId: "21" }), 201)
const SERVER_ERROR = () => jsonResponse('{"status":500,"code":"X","message":"장애"}', 500)
const REJECTED = () => jsonResponse('{"status":400,"code":"INVALID","message":"수량 오류"}', 400)

/** 호출 순서대로 응답을 내주는 POST 대역, 다 쓰면 마지막 응답을 반복 */
function scriptedPost(...handlers: RouteHandler[]) {
  let calls = 0
  const fetchMock = stubFetchRoutes({
    [ORDERS_ROUTE]: (url, init) => handlers[Math.min(calls++, handlers.length - 1)](url, init),
  })
  const bodies = () =>
    fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as Record<string, unknown>)
  return { fetchMock, bodies }
}

const settle = () => vi.advanceTimersByTimeAsync(0)
const waitRetry = () => vi.advanceTimersByTimeAsync(ORDER_RETRY_DELAY_MS)

let queryClient: QueryClient

beforeEach(() => {
  vi.useFakeTimers()
  queryClient = new QueryClient()
})

afterEach(() => {
  stopOrderAttempts(queryClient)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const storeOf = (accountId = 1) => orderAttemptStore(queryClient, accountId)

describe("주문 시도 저장소 — 접수 확정(L1)", () => {
  it("2xx 로 주문이 오면 확정하고 이 계좌의 주문·포지션·계좌 상세를 무효화한다", async () => {
    scriptedPost(CREATED)
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")
    const store = storeOf()

    expect(store.submit(CONTENT)).toBe(true)
    expect(store.snapshot()?.phase).toBe("sending")
    await settle()

    expect(store.snapshot()).toMatchObject({ phase: "confirmed", order: { orderId: 21 } })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.orders(1) })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.positions(1) })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.accountDetail(1) })
  })
})

describe("주문 시도 저장소 — 접수 여부를 모를 때(L1)", () => {
  it.each([
    ["HTTP 500", SERVER_ERROR],
    ["HTTP 502", () => jsonResponse("<html>Bad Gateway</html>", 502)],
    ["HTTP 504", () => jsonResponse("", 504)],
    ["HTTP 408", () => jsonResponse("", 408)],
    ["HTTP 429", () => jsonResponse("", 429)],
    ["2xx 인데 해독 실패", () => jsonResponse('{"orderId":"쓰레기"}', 201)],
  ])("%s 는 실패가 아니라 «접수 확인 중» 이고 같은 키·같은 본문으로 다시 보내 확정한다", async (_label, unknown) => {
    const { bodies } = scriptedPost(unknown, CREATED)
    const store = storeOf()

    store.submit(CONTENT)
    await settle()

    expect(store.snapshot()?.phase).toBe("unconfirmed")
    expect(store.isActive()).toBe(true)
    await waitRetry()

    expect(store.snapshot()).toMatchObject({ phase: "confirmed", order: { orderId: 21 } })
    const [first, second] = bodies()
    expect(second).toEqual(first)
    expect(typeof first.idempotencyKey).toBe("string")
  })

  it("연결 실패(응답 유실)도 «접수 확인 중» 이고 재전송은 같은 키이며, 서버가 기존 주문을 돌려주면 그 주문으로 확정한다", async () => {
    let calls = 0
    const fetchMock = stubFetchRoutes({
      [ORDERS_ROUTE]: () => {
        calls += 1
        if (calls === 1) throw new TypeError("Failed to fetch")
        return jsonResponse(orderItem({ orderId: "77" }), 200)
      },
    })
    const store = storeOf()

    store.submit(CONTENT)
    await settle()
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    await waitRetry()

    expect(store.snapshot()).toMatchObject({ phase: "confirmed", order: { orderId: 77 } })
    const keys = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).idempotencyKey)
    expect(new Set(keys).size).toBe(1)
  })

  it("서버가 계속 죽어 있으면 «접수 확인 중» 을 유지하고 실패로 단정하지 않으며 키는 하나뿐이다", async () => {
    const { bodies, fetchMock } = scriptedPost(SERVER_ERROR)
    const store = storeOf()

    store.submit(CONTENT)
    await settle()
    for (let round = 0; round < 12; round += 1) await waitRetry()

    expect(store.snapshot()?.phase).toBe("unconfirmed")
    expect(fetchMock.mock.calls.length).toBeGreaterThan(10)
    expect(new Set(bodies().map((body) => body.idempotencyKey)).size).toBe(1)
  })

  it("제한 시간 안에 응답이 없어도 «접수 확인 중» 으로 보고 재전송한다", async () => {
    let calls = 0
    stubFetchRoutes({
      [ORDERS_ROUTE]: () => {
        calls += 1
        return calls === 1 ? new Promise<never>(() => undefined) : CREATED()
      },
    })
    const store = storeOf()

    store.submit(CONTENT)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    await waitRetry()

    expect(store.snapshot()?.phase).toBe("confirmed")
  })

  it("접수 확인 중에는 이 계좌의 주문 목록(orders)을 다시 받게 한다(L5)", async () => {
    scriptedPost(SERVER_ERROR)
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")
    const store = storeOf()

    store.submit(CONTENT)
    await settle()

    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.orders(1) })
  })
})

describe("주문 시도 저장소 — 새 키가 나가는 경로(L1)", () => {
  it("보내는 중·접수 확인 중에는 다른 내용이든 같은 내용이든 새 제출을 받지 않는다", async () => {
    const { fetchMock } = scriptedPost(SERVER_ERROR)
    const store = storeOf()
    store.submit(CONTENT)

    expect(store.submit({ ...CONTENT, quantity: requireDecimal("11") })).toBe(false)
    await settle()
    expect(store.submit(CONTENT)).toBe(false)
    expect(store.submit({ ...CONTENT, quantity: requireDecimal("11") })).toBe(false)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("보내는 중·접수 확인 중에는 초기화(clear)로 키를 버릴 수 없다", async () => {
    const { bodies } = scriptedPost(SERVER_ERROR, CREATED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()

    store.clear()
    store.clearSettled()
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    await waitRetry()

    expect(store.snapshot()?.phase).toBe("confirmed")
    expect(new Set(bodies().map((body) => body.idempotencyKey)).size).toBe(1)
  })

  it("같은 queryClient·계좌는 같은 저장소(화면이 다시 그려져도 시도가 남음), 계좌가 다르면 따로다", () => {
    expect(orderAttemptStore(queryClient, 1)).toBe(orderAttemptStore(queryClient, 1))
    expect(orderAttemptStore(queryClient, 1)).not.toBe(orderAttemptStore(queryClient, 2))
  })
})

describe("주문 시도 저장소 — 명확한 거절(L1)", () => {
  it("검증 4xx 는 «거절» 로 끝나고 재전송하지 않으며 주문 목록을 다시 받게 한다", async () => {
    const { fetchMock } = scriptedPost(REJECTED)
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")
    const store = storeOf()

    store.submit(CONTENT)
    await settle()
    await vi.advanceTimersByTimeAsync(ORDER_RETRY_DELAY_MS * 5)

    expect(store.snapshot()).toMatchObject({ phase: "rejected", error: { status: 400 } })
    expect(store.isActive()).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.orders(1) })
  })

  it("거절 뒤 같은 내용으로 다시 내면 같은 키, 내용이 바뀌면 새 키", async () => {
    const { bodies } = scriptedPost(REJECTED, REJECTED, CREATED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()

    expect(store.submit(CONTENT)).toBe(true)
    await settle()
    expect(store.submit({ ...CONTENT, quantity: requireDecimal("11") })).toBe(true)
    await settle()

    const [first, second, third] = bodies()
    expect(second.idempotencyKey).toBe(first.idempotencyKey)
    expect(third.idempotencyKey).not.toBe(first.idempotencyKey)
    expect(third.quantity).toBe("11")
  })

  it("확정 뒤 clear 로 비우면 다음 주문은 새 키를 쓴다", async () => {
    const { bodies } = scriptedPost(CREATED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()

    store.clear()
    expect(store.snapshot()).toBeNull()
    store.submit(CONTENT)
    await settle()

    const [first, second] = bodies()
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey)
  })

  it("clearSettled 는 확정·거절 기록만 지운다", async () => {
    scriptedPost(REJECTED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()

    store.clearSettled()

    expect(store.snapshot()).toBeNull()
  })
})

describe("주문 시도 저장소 — 확정 알림과 시도 번호", () => {
  it("확정되면 제출 때 받은 onConfirmed 를 한 번 부르고, 거절·접수 확인 중에는 부르지 않는다", async () => {
    scriptedPost(SERVER_ERROR, CREATED)
    const onConfirmed = vi.fn()
    const store = storeOf()

    store.submit(CONTENT, onConfirmed)
    await settle()
    expect(onConfirmed).not.toHaveBeenCalled()
    await waitRetry()

    expect(onConfirmed).toHaveBeenCalledTimes(1)
  })

  it("확정 뒤 처리 코드(onConfirmed)가 던져도 접수 실패로 보지 않아 재전송하지 않고, 결함은 삼키지 않고 기록한다(AE21)", async () => {
    const { fetchMock } = scriptedPost(CREATED)
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")
    const store = storeOf()

    store.submit(CONTENT, () => {
      throw new TypeError("화면 결함")
    })
    await settle()
    await waitRetry()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(store.snapshot()?.phase).toBe("confirmed")
    expect(logged).toHaveBeenCalledWith("주문 시도 처리 결함", expect.any(TypeError))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.positions(1) })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.accountDetail(1) })
    logged.mockRestore()
  })

  it("거절이면 onConfirmed 를 부르지 않는다", async () => {
    scriptedPost(REJECTED)
    const onConfirmed = vi.fn()
    const store = storeOf()

    store.submit(CONTENT, onConfirmed)
    await settle()

    expect(onConfirmed).not.toHaveBeenCalled()
  })

  it("제출마다 시도 번호가 1씩 늘어난다(대화상자가 어느 제출에 속하는지 가리는 용도)", async () => {
    scriptedPost(REJECTED)
    const store = storeOf()

    store.submit(CONTENT)
    await settle()
    const first = store.snapshot()?.serial
    store.submit(CONTENT)

    expect(store.snapshot()?.serial).toBe((first ?? 0) + 1)
  })
})

describe("주문 시도 저장소 — 정리", () => {
  it("stopOrderAttempts 는 재전송 타이머를 멈춘다", async () => {
    const { fetchMock } = scriptedPost(SERVER_ERROR)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()

    stopOrderAttempts(queryClient)
    await vi.advanceTimersByTimeAsync(ORDER_RETRY_DELAY_MS * 5)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

const distinctKeys = (bodies: () => Record<string, unknown>[]) => new Set(bodies().map((body) => body.idempotencyKey)).size

/** 모름 한 번 뒤 4xx 가 ORDER_NEEDS_CHECK_AFTER 번 이어진 상태까지 진행 */
async function reachNeedsCheck(store: ReturnType<typeof storeOf>) {
  store.submit(CONTENT)
  await settle()
  for (let round = 0; round < ORDER_NEEDS_CHECK_AFTER; round += 1) await waitRetry()
}

describe("주문 시도 저장소 — 모름이었던 키는 뒤 4xx 로 거절 확정하지 않는다(R2-01·FH2)", () => {
  it("모름(500) 뒤 재전송이 400 을 받아도 «거절» 이 아니라 접수 확인 중이고, 내용을 바꿔도 새 키가 나가지 않는다", async () => {
    const { bodies, fetchMock } = scriptedPost(SERVER_ERROR, REJECTED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()

    await waitRetry()

    expect(store.snapshot()?.phase).toBe("unconfirmed")
    expect(store.snapshot()?.error).toBeNull()
    expect(store.isActive()).toBe(true)
    expect(store.submit({ ...CONTENT, quantity: requireDecimal("11") })).toBe(false)
    await waitRetry()
    expect(fetchMock.mock.calls.length).toBeGreaterThan(2)
    expect(distinctKeys(bodies)).toBe(1)
  })

  it("모름 뒤 400 이 와도 계속 같은 키로 다시 보내, 앞 전송의 주문이 확정되면 그 주문으로 확정한다", async () => {
    const { bodies } = scriptedPost(SERVER_ERROR, REJECTED, REJECTED, CREATED)
    const store = storeOf()
    const onConfirmed = vi.fn()
    store.submit(CONTENT, onConfirmed)
    await settle()
    await waitRetry()
    await waitRetry()
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    await waitRetry()

    expect(store.snapshot()).toMatchObject({ phase: "confirmed", order: { orderId: 21 } })
    expect(onConfirmed).toHaveBeenCalledTimes(1)
    expect(distinctKeys(bodies)).toBe(1)
  })

  it("연결 실패 뒤 4xx 도 같다(모름이 된 키는 어떤 모름이든 거절로 못 바뀜)", async () => {
    let calls = 0
    stubFetchRoutes({
      [ORDERS_ROUTE]: () => {
        calls += 1
        if (calls === 1) throw new TypeError("Failed to fetch")
        return REJECTED()
      },
    })
    const store = storeOf()
    store.submit(CONTENT)
    await settle()
    await waitRetry()

    expect(store.snapshot()?.phase).toBe("unconfirmed")
  })

  it("2xx 해독 실패 뒤 4xx 도 거절로 확정하지 않는다", async () => {
    scriptedPost(UNREADABLE, REJECTED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()
    await waitRetry()

    expect(store.snapshot()?.phase).toBe("unconfirmed")
  })

  it("모름 뒤 4xx 가 연속 3번이면 «접수 여부 확인 필요» 가 되고, 새 제출·초기화는 여전히 막히며 같은 키로 계속 다시 보낸다", async () => {
    const { bodies, fetchMock } = scriptedPost(SERVER_ERROR, REJECTED)
    const store = storeOf()
    await reachNeedsCheck(store)

    expect(store.snapshot()?.phase).toBe("needsCheck")
    expect(store.isActive()).toBe(true)
    expect(store.submit(CONTENT)).toBe(false)
    expect(store.submit({ ...CONTENT, quantity: requireDecimal("11") })).toBe(false)
    store.clear()
    store.clearSettled()
    expect(store.snapshot()?.phase).toBe("needsCheck")
    const before = fetchMock.mock.calls.length
    await waitRetry()
    expect(fetchMock.mock.calls.length).toBe(before + 1)
    expect(store.snapshot()?.phase).toBe("needsCheck")
    expect(distinctKeys(bodies)).toBe(1)
  })

  it("4xx 가 2번뿐이거나 중간에 4xx 가 아닌 모름이 끼면 연속이 끊겨 «확인 필요» 가 아니다", async () => {
    scriptedPost(SERVER_ERROR, REJECTED, REJECTED, SERVER_ERROR, REJECTED, REJECTED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()
    for (let round = 0; round < 5; round += 1) await waitRetry()

    expect(store.snapshot()?.phase).toBe("unconfirmed")
  })

  it("2xx 해독 실패가 연속 3번이면 같은 «접수 여부 확인 필요» 가 된다", async () => {
    scriptedPost(UNREADABLE)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    await waitRetry()
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    await waitRetry()

    expect(store.snapshot()?.phase).toBe("needsCheck")
  })

  it("«확인 필요» 중에도 서버가 2xx 를 주면 그 주문으로 확정하고 onConfirmed 를 한 번 부른다", async () => {
    const { bodies } = scriptedPost(SERVER_ERROR, REJECTED, REJECTED, REJECTED, CREATED)
    const onConfirmed = vi.fn()
    const store = storeOf()
    store.submit(CONTENT, onConfirmed)
    await settle()
    for (let round = 0; round < ORDER_NEEDS_CHECK_AFTER; round += 1) await waitRetry()
    expect(store.snapshot()?.phase).toBe("needsCheck")
    await waitRetry()

    expect(store.snapshot()).toMatchObject({ phase: "confirmed", order: { orderId: 21 } })
    expect(onConfirmed).toHaveBeenCalledTimes(1)
    expect(distinctKeys(bodies)).toBe(1)
  })

  it("«확인 필요» 에서만 abandon 으로 시도를 버릴 수 있고, 그 뒤 첫 제출이 새 키 하나를 쓰며 옛 키의 재전송은 멈춘다", async () => {
    const { bodies, fetchMock } = scriptedPost(SERVER_ERROR, REJECTED, REJECTED, REJECTED, CREATED)
    const store = storeOf()
    store.submit(CONTENT)
    await settle()
    expect(store.abandon()).toBe(false)
    expect(store.snapshot()?.phase).toBe("unconfirmed")
    for (let round = 0; round < ORDER_NEEDS_CHECK_AFTER; round += 1) await waitRetry()
    const oldCalls = fetchMock.mock.calls.length

    expect(store.abandon()).toBe(true)
    expect(store.snapshot()).toBeNull()
    await vi.advanceTimersByTimeAsync(ORDER_RETRY_DELAY_MS * 3)
    expect(fetchMock.mock.calls.length).toBe(oldCalls)
    expect(store.submit(CONTENT)).toBe(true)
    await settle()

    expect(distinctKeys(bodies)).toBe(2)
    expect(bodies().at(-1)?.idempotencyKey).not.toBe(bodies()[0].idempotencyKey)
  })

  describe("버린 시도의 늦은 응답", () => {
    /** 모름 → 4xx 3번(확인 필요) 뒤, 다음 전송은 resolve 를 밖으로 빼 둔 채 대기 */
    function pendingAfterNeedsCheck() {
      const late: Array<(response: FakeResponse) => void> = []
      let calls = 0
      const fetchMock = stubFetchRoutes({
        [ORDERS_ROUTE]: () => {
          calls += 1
          if (calls === 1) return SERVER_ERROR()
          if (calls <= 1 + ORDER_NEEDS_CHECK_AFTER) return REJECTED()
          return new Promise<FakeResponse>((resolve) => late.push(resolve))
        },
      })
      return { late, fetchMock }
    }

    it("늦은 모름 응답은 저장소를 되살리거나 재전송 타이머를 다시 켜지 않는다", async () => {
      const { late, fetchMock } = pendingAfterNeedsCheck()
      const store = storeOf()
      await reachNeedsCheck(store)
      await waitRetry()
      expect(late).toHaveLength(1)

      store.abandon()
      late[0](SERVER_ERROR())
      await settle()
      const after = fetchMock.mock.calls.length
      await vi.advanceTimersByTimeAsync(ORDER_RETRY_DELAY_MS * 3)

      expect(store.snapshot()).toBeNull()
      expect(fetchMock.mock.calls.length).toBe(after)
    })

    it("늦은 2xx 는 저장소를 되살리지 않고 확정 알림도 부르지 않으며 주문 목록을 다시 받게 한다", async () => {
      const { late } = pendingAfterNeedsCheck()
      const store = storeOf()
      const onConfirmed = vi.fn()
      store.submit(CONTENT, onConfirmed)
      await settle()
      for (let round = 0; round < ORDER_NEEDS_CHECK_AFTER; round += 1) await waitRetry()
      await waitRetry()
      const invalidate = vi.spyOn(queryClient, "invalidateQueries")

      store.abandon()
      late[0](CREATED())
      await settle()

      expect(store.snapshot()).toBeNull()
      expect(onConfirmed).not.toHaveBeenCalled()
      expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.orders(1) })
    })
  })
})
