import { within } from "@testing-library/dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, useEffect } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { EXECUTION_EVENT_DATA } from "@/test/fixtures/backend-responses"
import { FakeEventSource } from "@/test/fake-event-source"
import { click } from "@/test/interact"
import { cleanup, render } from "@/test/render"

import {
  ExecutionStreamProvider,
  useExecutionCount,
  useExecutionStreamStatus,
  useToastPush,
} from "./execution-stream-provider"

function StatusProbe() {
  return (
    <>
      <p>연결 {useExecutionStreamStatus()}</p>
      <p>체결 {useExecutionCount()}건</p>
    </>
  )
}

async function mount() {
  const queryClient = new QueryClient()
  const invalidate = vi.spyOn(queryClient, "invalidateQueries")
  const container = await render(
    <QueryClientProvider client={queryClient}>
      <ExecutionStreamProvider createSource={(url) => new FakeEventSource(url)}>
        <StatusProbe />
      </ExecutionStreamProvider>
    </QueryClientProvider>
  )
  return { view: within(container), invalidate }
}

async function receive(data: string) {
  await act(async () => {
    FakeEventSource.latest.emit("execution", data)
  })
}

const withEvent = (changes: [string, string][]) =>
  changes.reduce((data, [from, to]) => data.replace(from, to), EXECUTION_EVENT_DATA)

beforeEach(() => {
  FakeEventSource.reset()
})

afterEach(async () => {
  await cleanup()
  vi.useRealTimers()
})

describe("ExecutionStreamProvider — 체결 토스트(v3 §2-7)", () => {
  it("체결을 받으면 «매수 체결» 토스트에 종목 코드·수량·가격·주문 번호를 보인다", async () => {
    const { view } = await mount()

    await receive(EXECUTION_EVENT_DATA)

    const region = within(view.getByRole("region", { name: "체결 알림" }))
    expect(region.getByText("매수 체결")).toBeTruthy()
    expect(region.getByText("005930 10 @ 71,000.5000원")).toBeTruthy()
    expect(region.getByText("주문 번호 7")).toBeTruthy()
  })

  it("종목명이 있으면 코드 대신 종목명을, 매도는 «매도 체결», 원화 밖은 «$» 로 보인다", async () => {
    const { view } = await mount()

    await receive(
      withEvent([
        ['"tickerName":null', '"tickerName":"Apple"'],
        ['"side":"BUY"', '"side":"SELL"'],
        ['"currency":"KRW"', '"currency":"USD"'],
        ['"price":"71000.5000"', '"price":"190.25"'],
      ])
    )

    expect(view.getByText("매도 체결")).toBeTruthy()
    expect(view.getByText("Apple 10 @ $190.25")).toBeTruthy()
  })

  it("토스트는 최대 5개이고 넘치면 가장 오래된 것부터 사라진다", async () => {
    const { view } = await mount()

    for (const orderId of [1, 2, 3, 4, 5, 6]) {
      await receive(withEvent([['"orderId":7', `"orderId":${orderId}`]]))
    }

    expect(view.getAllByRole("button", { name: "체결 알림 닫기" })).toHaveLength(5)
    expect(view.queryByText("주문 번호 1")).toBeNull()
    expect(view.getByText("주문 번호 6")).toBeTruthy()
  })

  describe("구독 결과 같은 알림과 한 스택을 쓸 때 서로 밀어내지 않는다(R1-C1)", () => {
    let pushNotice: (title: string) => void = () => undefined

    function NoticePusher() {
      const push = useToastPush()
      useEffect(() => {
        pushNotice = (title) => push({ tone: "neutral", title, detail: null, note: null })
      }, [push])
      return null
    }

    async function mountWithNotices() {
      const container = await render(
        <QueryClientProvider client={new QueryClient()}>
          <ExecutionStreamProvider createSource={(url) => new FakeEventSource(url)}>
            <NoticePusher />
          </ExecutionStreamProvider>
        </QueryClientProvider>
      )
      return within(container)
    }

    const notify = (title: string) =>
      act(async () => {
        pushNotice(title)
      })

    it("체결 토스트 뒤에 알림이 5건을 넘게 이어져도 체결 토스트는 그대로 남고 4.5초 뒤 스스로 닫힌다", async () => {
      vi.useFakeTimers()
      const view = await mountWithNotices()
      await receive(EXECUTION_EVENT_DATA)

      for (const index of [1, 2, 3, 4, 5, 6, 7]) await notify(`구독 ${index}`)

      expect(view.getByText("매수 체결")).toBeTruthy()
      expect(view.queryByText("구독 1")).toBeNull()
      expect(view.getByText("구독 7")).toBeTruthy()
      await act(async () => {
        vi.advanceTimersByTime(4500)
      })
      expect(view.queryByText("매수 체결")).toBeNull()
    })

    it("알림 뒤에 체결이 5건을 넘게 이어져도 알림은 그대로 남는다", async () => {
      const view = await mountWithNotices()
      await notify("구독했습니다")

      for (const orderId of [1, 2, 3, 4, 5, 6, 7]) {
        await receive(withEvent([['"orderId":7', `"orderId":${orderId}`]]))
      }

      expect(view.getByText("구독했습니다")).toBeTruthy()
      expect(view.queryByText("주문 번호 2")).toBeNull()
      expect(view.getByText("주문 번호 7")).toBeTruthy()
    })

    it("알림 종류끼리는 자기 안에서 5칸이고 체결과 따로 센다", async () => {
      const view = await mountWithNotices()
      await receive(EXECUTION_EVENT_DATA)

      for (const index of [1, 2, 3, 4, 5, 6]) await notify(`알림 ${index}`)

      expect(view.getAllByRole("button", { name: "체결 알림 닫기" })).toHaveLength(6)
    })
  })

  it("4.5초 뒤 자동으로 닫힌다", async () => {
    vi.useFakeTimers()
    const { view } = await mount()
    await receive(EXECUTION_EVENT_DATA)

    await act(async () => {
      vi.advanceTimersByTime(4499)
    })
    expect(view.getByText("매수 체결")).toBeTruthy()

    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(view.queryByText("매수 체결")).toBeNull()
  })

  it("닫기 버튼으로 수동으로 닫는다", async () => {
    const { view } = await mount()
    await receive(EXECUTION_EVENT_DATA)

    await click(view.getByRole("button", { name: "체결 알림 닫기" }))

    expect(view.queryByText("매수 체결")).toBeNull()
  })

  it("해석 못 할 이벤트는 조용히 버리지 않고 안내 토스트를 보인다", async () => {
    const { view, invalidate } = await mount()

    await receive("not json")

    expect(view.getByText("체결 알림을 해석하지 못했습니다")).toBeTruthy()
    expect(invalidate).toHaveBeenCalled()
  })
})

describe("ExecutionStreamProvider — 무효화·연결 상태", () => {
  it("체결 수신마다 주문·포지션 쿼리를 무효화한다", async () => {
    const { invalidate } = await mount()

    await receive(EXECUTION_EVENT_DATA)

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["orders"] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["positions"] })
  })

  it("체결이 예수금·홀드 금액을 바꾸므로 계좌 상세 쿼리도 무효화한다", async () => {
    const { invalidate } = await mount()

    await receive(EXECUTION_EVENT_DATA)

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["account-detail"] })
  })

  it("받은 체결 수를 아래로 내려준다(원장 대사가 대사 중 체결을 알아챔, EDGE-08)", async () => {
    const { view } = await mount()
    expect(view.getByText("체결 0건")).toBeTruthy()

    await receive(EXECUTION_EVENT_DATA)
    await receive("not json")

    expect(view.getByText("체결 2건")).toBeTruthy()
  })

  it("연결 상태를 아래로 내려준다(연결 중 → 열림 → 재연결 중)", async () => {
    const { view } = await mount()
    expect(view.getByText("연결 connecting")).toBeTruthy()

    await act(async () => FakeEventSource.latest.open())
    expect(view.getByText("연결 open")).toBeTruthy()

    await act(async () => FakeEventSource.latest.failRetrying())
    expect(view.getByText("연결 reconnecting")).toBeTruthy()
  })

  it("정리하면 연결을 닫는다", async () => {
    await mount()
    const source = FakeEventSource.latest

    await cleanup()

    expect(source.closed).toBe(true)
  })
})
