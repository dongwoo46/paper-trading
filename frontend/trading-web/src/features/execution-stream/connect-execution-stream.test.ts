import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { FakeEventSource } from "@/test/fake-event-source"

import {
  connectExecutionStream,
  EXECUTION_STREAM_URL,
  type StreamStatus,
} from "./connect-execution-stream"

function connect() {
  const statuses: StreamStatus[] = []
  const received: string[] = []
  const dispose = connectExecutionStream({
    createSource: (url) => new FakeEventSource(url),
    onStatus: (status) => statuses.push(status),
    onExecutionData: (data) => received.push(data),
  })
  return { statuses, received, dispose }
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeEventSource.reset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("connectExecutionStream — EDGE-02·AS-05", () => {
  it("체결 스트림 주소로 연결을 시작하고 열리면 open 이 된다", () => {
    const { statuses } = connect()

    expect(FakeEventSource.latest.url).toBe(EXECUTION_STREAM_URL)
    expect(EXECUTION_STREAM_URL).toBe("/api/v1/executions/stream")
    expect(statuses).toEqual(["connecting"])

    FakeEventSource.latest.open()
    expect(statuses).toEqual(["connecting", "open"])
  })

  it("execution 이벤트의 data 문자열을 그대로 넘긴다", () => {
    const { received } = connect()

    FakeEventSource.latest.open()
    FakeEventSource.latest.emit("execution", '{"executionId":1}')

    expect(received).toEqual(['{"executionId":1}'])
  })

  it("오류가 나면(브라우저가 자체 재연결 중이어도) 그 연결을 닫고 3초 뒤 직접 새로 연다(T5)", () => {
    const { statuses } = connect()
    const first = FakeEventSource.latest
    first.open()

    first.failRetrying()

    expect(first.closed).toBe(true)
    expect(statuses.at(-1)).toBe("reconnecting")
    vi.advanceTimersByTime(2999)
    expect(FakeEventSource.instances).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances).toHaveLength(2)
  })

  it("재연결이 브라우저 기본 지연(Firefox 5초)이 아니라 우리 간격으로 열려 5초 유예 안에 끝난다(T5)", () => {
    const { statuses } = connect()
    FakeEventSource.latest.open()

    FakeEventSource.latest.failRetrying()
    vi.advanceTimersByTime(3000)
    vi.advanceTimersByTime(1500)
    FakeEventSource.latest.open()
    vi.advanceTimersByTime(10_000)

    expect(statuses).toEqual(["connecting", "open", "reconnecting", "open"])
  })

  it("오류 뒤 5초 동안 열리지 않으면 그때 끊김이 된다", () => {
    const { statuses } = connect()
    FakeEventSource.latest.open()

    FakeEventSource.latest.failRetrying()
    vi.advanceTimersByTime(4999)
    expect(statuses.at(-1)).toBe("reconnecting")

    vi.advanceTimersByTime(1)
    expect(statuses.at(-1)).toBe("disconnected")
  })

  it("유예 중 재연결이 또 실패해도 5초 기준은 첫 오류 시각이다", () => {
    const { statuses } = connect()
    FakeEventSource.latest.open()

    FakeEventSource.latest.failRetrying()
    vi.advanceTimersByTime(3000)
    FakeEventSource.latest.failRetrying()
    vi.advanceTimersByTime(2000)

    expect(statuses.at(-1)).toBe("disconnected")
  })

  it("끊김 뒤에도 재시도를 계속하고 다시 열리면 open 으로 돌아온다(T7)", () => {
    const { statuses } = connect()
    FakeEventSource.latest.open()
    FakeEventSource.latest.failRetrying()
    vi.advanceTimersByTime(5000)
    expect(statuses.at(-1)).toBe("disconnected")

    FakeEventSource.latest.failRetrying()
    vi.advanceTimersByTime(3000)
    FakeEventSource.latest.open()

    expect(statuses.at(-1)).toBe("open")
  })

  it("브라우저가 재연결을 포기해도(CLOSED) 같은 간격으로 새 연결을 만든다", () => {
    connect()
    const first = FakeEventSource.latest
    first.open()

    first.failClosed()
    expect(first.closed).toBe(true)
    vi.advanceTimersByTime(2999)
    expect(FakeEventSource.instances).toHaveLength(1)

    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances).toHaveLength(2)
  })

  it("같은 연결이 오류를 두 번 내도 재연결은 한 번만 예약한다", () => {
    connect()
    const first = FakeEventSource.latest
    first.open()

    first.failClosed()
    first.failClosed()
    vi.advanceTimersByTime(3000)

    expect(FakeEventSource.instances).toHaveLength(2)
  })

  it("중단하면 연결을 닫고 예약된 상태 변경·재연결을 취소한다", () => {
    const { statuses, dispose } = connect()
    const first = FakeEventSource.latest
    first.open()
    first.failClosed()

    dispose()
    vi.advanceTimersByTime(60_000)

    expect(first.closed).toBe(true)
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(statuses.at(-1)).toBe("reconnecting")
  })
})
