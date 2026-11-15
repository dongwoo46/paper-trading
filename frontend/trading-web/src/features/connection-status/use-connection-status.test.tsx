import { within } from "@testing-library/dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  SUBSCRIPTION_STATUS_BODY,
  subscriptionStatusBody,
  wsHealthBody,
} from "@/test/fixtures/backend-responses"
import { eventually } from "@/test/interact"
import { cleanup, render } from "@/test/render"
import { deferredResponse, jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { useConnectionStatus } from "./use-connection-status"

function Probe() {
  const { broker, collector } = useConnectionStatus()
  return (
    <p>
      브로커 {broker} · 수집 {collector}
    </p>
  )
}

const mount = async () =>
  within(
    await render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <Probe />
      </QueryClientProvider>
    )
  )

const serverError = () => jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)

afterEach(async () => {
  await cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("useConnectionStatus — 내비 상태 점(v3 §2-2)", () => {
  it("응답을 기다리는 동안은 확인 중이다", async () => {
    const pending = deferredResponse()
    stubFetchRoutes({
      "/api/kis/ws/health": () => pending.promise as never,
      "/api/subscriptions/status": () => pending.promise as never,
    })

    const view = await mount()

    expect(view.getByText("브로커 checking · 수집 checking")).toBeTruthy()
  })

  it("KIS WebSocket 이 모두 연결됨이고 수집 응답이 오면 둘 다 정상이다", async () => {
    stubFetchRoutes({
      "/api/kis/ws/health": wsHealthBody("CONNECTED", "CONNECTED"),
      "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
    })

    const view = await mount()

    await eventually(() => view.getByText("브로커 ok · 수집 ok"))
  })

  it.each([
    [["CONNECTED", "RECONNECTING"], "warn"],
    [["CONNECTED", "DISCONNECTED"], "error"],
    [["RECONNECTING", "DISCONNECTED"], "error"],
    [[], "warn"],
  ])("연결 상태 %j 는 브로커 점이 %s 이다", async (statuses, expected) => {
    stubFetchRoutes({
      "/api/kis/ws/health": wsHealthBody(...statuses),
      "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
    })

    const view = await mount()

    await eventually(() => view.getByText(`브로커 ${expected} · 수집 ok`))
  })

  it.each([
    [["CONNECTED", "CONNECTED"], "ok"],
    [["CONNECTED", "RECONNECTING"], "warn"],
    [["CONNECTED", "DISCONNECTED"], "error"],
    [["RECONNECTING", "DISCONNECTED"], "error"],
    [[], "warn"],
  ])("수집 연결 상태 %j 는 수집 점이 %s 이다(T6)", async (statuses, expected) => {
    stubFetchRoutes({
      "/api/kis/ws/health": wsHealthBody("CONNECTED"),
      "/api/subscriptions/status": subscriptionStatusBody(...statuses),
    })

    const view = await mount()

    await eventually(() => view.getByText(`브로커 ok · 수집 ${expected}`))
  })

  it("두 요청은 서로 따로 오류가 된다", async () => {
    stubFetchRoutes({
      "/api/kis/ws/health": serverError,
      "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
    })

    const view = await mount()

    await eventually(() => view.getByText("브로커 error · 수집 ok"))
  })

  it("수집 현황 요청이 실패하면 수집 점만 오류다", async () => {
    stubFetchRoutes({
      "/api/kis/ws/health": wsHealthBody("CONNECTED"),
      "/api/subscriptions/status": serverError,
    })

    const view = await mount()

    await eventually(() => view.getByText("브로커 ok · 수집 error"))
  })

  it("10초마다 다시 조회한다(FLAG-07)", async () => {
    vi.useFakeTimers()
    const fetchMock = stubFetchRoutes({
      "/api/kis/ws/health": wsHealthBody("CONNECTED"),
      "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
    })
    await mount()
    const healthCalls = () =>
      fetchMock.mock.calls.filter(([url]) => String(url) === "/api/kis/ws/health").length

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9999)
    })
    expect(healthCalls()).toBe(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(healthCalls()).toBe(2)
  })
})
