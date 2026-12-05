import { within } from "@testing-library/dom"
import axe from "axe-core"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  apiErrorBody,
  ingestHealthBody,
  routingStatusBody,
  subscriptionStatusModes,
  wsHealthModes,
} from "@/test/fixtures/backend-responses"
import { click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"
import { formatLocalDateTime } from "@/shared/lib/datetime"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

type Responses = Record<string, RouteHandler | string>
type Scope = ReturnType<typeof within>

const STATUS = "/api/subscriptions/status"
const WS_HEALTH = "/api/kis/ws/health"
const ROUTING = "/api/subscriptions/routing-status"
const INGEST = "/api/internal/kis/orderbook/ingest-health"

const routingByMode: RouteHandler = (url) =>
  jsonResponse(
    url.includes("mode=paper")
      ? routingStatusBody("paper", { manual: 2, favorites: 1, strategy: 3 })
      : routingStatusBody("live")
  )

const healthRoutes = (overrides: Responses = {}): Responses => ({
  [STATUS]: subscriptionStatusModes(
    3,
    41,
    { mode: "paper", connectionStatus: "CONNECTED" },
    { mode: "live", connectionStatus: "DISCONNECTED" }
  ),
  [WS_HEALTH]: wsHealthModes(
    { mode: "paper", status: "CONNECTED", lastConnectedAt: "2026-11-15T01:00:00Z", reconnectAttempts: 1 },
    { mode: "live", status: "DISCONNECTED", lastConnectedAt: null, reconnectAttempts: 4 }
  ),
  [ROUTING]: routingByMode,
  [INGEST]: ingestHealthBody(),
  ...overrides,
})

async function openCollector(responses: Responses = healthRoutes()) {
  const app = await renderApp({ path: "/collector", responses })
  const main = within(app.view.getByRole("main"))
  return { ...app, main }
}

const region = (scope: Scope, name: string) => within(scope.getByRole("region", { name }))

async function findRegion(scope: Scope, name: string) {
  await eventually(() => scope.getByRole("region", { name }))
  return region(scope, name)
}

const getsOf = (fetchMock: ReturnType<typeof vi.fn>, route: string) =>
  fetchMock.mock.calls.filter(([url]) => String(url).split("?")[0] === route).length

describe("영역·문구(v3 §8-1, §11 뺀 영역 부재)", () => {
  it("제목·탭 둘(수집 현황·구독 관리)이 있고 수집 현황이 먼저 열린다", async () => {
    const { main } = await openCollector()

    expect(main.getByRole("heading", { level: 1, name: "수집 현황·구독 관리" })).toBeTruthy()
    const tabs = main.getAllByRole("tab").map((tab) => tab.textContent)
    expect(tabs).toEqual(["수집 현황", "구독 관리"])
    expect(main.getByRole("tab", { name: "수집 현황", selected: true })).toBeTruthy()
  })

  it("갱신 줄과 KIS 소스 카드(구독 슬롯·WebSocket 연결·라우팅·호가 수신)가 있다", async () => {
    const { main } = await openCollector()

    const card = await findRegion(main, "KIS 소스")
    for (const name of ["구독 슬롯", "WebSocket 연결", "라우팅", "호가 수신"]) {
      await findRegion(card, name)
    }
    expect(main.getByRole("button", { name: "새로 고침" })).toBeTruthy()
    expect(main.getByText("30초마다 자동 갱신")).toBeTruthy()
  })

  it("뺀 영역은 렌더되지 않는다: Upbit 소스 카드·지연 시계열·Redis·PostgreSQL·이벤트 버퍼·오류 로그", async () => {
    const { main } = await openCollector()
    const card = await findRegion(main, "KIS 소스")
    await eventually(() => region(card, "호가 수신").getByText("1200"))

    expect(main.queryByText(/Upbit|지연 시계열|Redis|PostgreSQL|이벤트 버퍼|오류 로그/)).toBeNull()
  })
})

describe("카드 상단 연결 끊김 줄(v2 §13-13, 한 모드라도 끊기면 그 모드 이름)", () => {
  it("끊긴 모드가 있으면 카드 상단에 오류 줄과 모드 이름을 보인다(live 끊김, paper 연결됨)", async () => {
    const { main } = await openCollector()
    const card = await findRegion(main, "KIS 소스")

    await eventually(() => card.getByText("KIS 소스 연결이 끊긴 모드: live"))

    const alert = card.getByText("KIS 소스 연결이 끊긴 모드: live").closest("[role=alert]")
    expect(alert).toBeTruthy()
    // 카드 제목 바로 아래, 줄 영역들보다 위
    const kids = Array.from((card.getByRole("heading", { level: 2, name: "KIS 소스" }).parentElement as HTMLElement).children)
    expect(kids.indexOf(alert as Element)).toBe(1)
  })

  it("WebSocket 연결 보고에서만 끊긴 모드(paper)도 이름에 오른다", async () => {
    const { main } = await openCollector(
      healthRoutes({
        [STATUS]: subscriptionStatusModes(3, 41, { mode: "paper", connectionStatus: "CONNECTED" }),
        [WS_HEALTH]: wsHealthModes({ mode: "paper", status: "DISCONNECTED" }),
        [ROUTING]: routingByMode,
      })
    )
    const card = await findRegion(main, "KIS 소스")

    await eventually(() => card.getByText("KIS 소스 연결이 끊긴 모드: paper"))
  })

  it("끊긴 모드가 없으면(재연결 중 포함) 카드 상단 오류 줄이 없다", async () => {
    const { main } = await openCollector(
      healthRoutes({
        [STATUS]: subscriptionStatusModes(3, 41, { mode: "paper", connectionStatus: "RECONNECTING" }),
        [WS_HEALTH]: wsHealthModes({ mode: "paper", status: "CONNECTED" }),
      })
    )
    const card = await findRegion(main, "KIS 소스")
    await eventually(() => region(card, "구독 슬롯").getByText("슬롯 3/41"))
    await eventually(() => region(card, "WebSocket 연결").getByRole("group", { name: "paper" }))

    expect(card.queryByText(/연결이 끊긴 모드/)).toBeNull()
  })
})

describe("KIS 소스 카드 값(서버 값 그대로)", () => {
  it("구독 슬롯: 사용/최대 슬롯과 모드별 연결 상태", async () => {
    const { main } = await openCollector()
    const card = await findRegion(main, "KIS 소스")

    const slots = await findRegion(card, "구독 슬롯")
    await eventually(() => slots.getByText("슬롯 3/41"))

    expect(within(slots.getByRole("group", { name: "paper" })).getByText("연결됨")).toBeTruthy()
    expect(within(slots.getByRole("group", { name: "live" })).getByText("끊김")).toBeTruthy()
  })

  it("WebSocket 연결: 모드마다 상태·마지막 연결 시각(없으면 «-»)·재연결 시도 횟수", async () => {
    const { main } = await openCollector()
    const card = await findRegion(main, "KIS 소스")

    const ws = await findRegion(card, "WebSocket 연결")
    await eventually(() => ws.getByRole("group", { name: "paper" }))

    const paper = within(ws.getByRole("group", { name: "paper" }))
    expect(paper.getByText("연결됨")).toBeTruthy()
    expect(paper.getByText(`마지막 연결 ${formatLocalDateTime("2026-11-15T01:00:00Z")}`)).toBeTruthy()
    expect(paper.getByText("재연결 시도 1회")).toBeTruthy()
    const live = within(ws.getByRole("group", { name: "live" }))
    expect(live.getByText("마지막 연결 -")).toBeTruthy()
    expect(live.getByText("재연결 시도 4회")).toBeTruthy()
  })

  it("라우팅: 요청은 모드마다 한 건, 수동·관심·전략 우선 종목 수", async () => {
    const { main, fetchMock } = await openCollector()
    const card = await findRegion(main, "KIS 소스")

    const routing = await findRegion(card, "라우팅")
    await eventually(() => routing.getByText("수동 2 · 관심 1 · 전략 우선 3"))

    expect(within(routing.getByRole("group", { name: "live" })).getByText("수동 0 · 관심 0 · 전략 우선 0")).toBeTruthy()
    const urls = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith(ROUTING))
    expect(urls.sort()).toEqual([`${ROUTING}?mode=live`, `${ROUTING}?mode=paper`])
  })

  it("호가 수신: 수신·파싱 실패 수·실패율(% 서버 원문)·마지막 수신 시각과 경과", async () => {
    const { main } = await openCollector(healthRoutes({ [INGEST]: ingestHealthBody({ parseFailRatePct: "0.2500" }) }))
    const card = await findRegion(main, "KIS 소스")

    const ingest = await findRegion(card, "호가 수신")
    await eventually(() => ingest.getByText("1200"))

    expect(within(ingest.getByRole("group", { name: "수신 건수" })).getByText("1200")).toBeTruthy()
    expect(within(ingest.getByRole("group", { name: "파싱 실패 수" })).getByText("3")).toBeTruthy()
    expect(within(ingest.getByRole("group", { name: "파싱 실패율" })).getByText("0.2500%")).toBeTruthy()
    expect(
      within(ingest.getByRole("group", { name: "마지막 수신" })).getByText(
        `${formatLocalDateTime(new Date(1763168400000).toISOString())} (2초 전)`
      )
    ).toBeTruthy()
  })

  it("한 번도 받지 못했으면(null) «수신 이력 없음»", async () => {
    const { main } = await openCollector(
      healthRoutes({ [INGEST]: ingestHealthBody({ receivedCount: "0", lastReceivedAtMs: "null", lastReceivedAgeMs: "null" }) })
    )
    const card = await findRegion(main, "KIS 소스")

    const ingest = await findRegion(card, "호가 수신")

    await eventually(() => within(ingest.getByRole("group", { name: "마지막 수신" })).getByText("수신 이력 없음"))
  })
})

describe("4상태·부분 실패", () => {
  it("로딩(응답 보류) 중에는 자리 표시를 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openCollector(healthRoutes({ [INGEST]: () => pending.promise }))
    const card = await findRegion(main, "KIS 소스")

    const ingest = await findRegion(card, "호가 수신")

    expect(ingest.getByRole("status")).toBeTruthy()
  })

  it("ingest-health 실패는 그 줄만 에러, 나머지 줄은 정상(RISK-11)", async () => {
    const { main } = await openCollector(
      healthRoutes({ [INGEST]: () => jsonResponse(apiErrorBody(404, "NOT_FOUND"), 404) })
    )
    const card = await findRegion(main, "KIS 소스")

    const ingest = await findRegion(card, "호가 수신")
    await eventually(() => ingest.getByRole("alert"))

    expect(ingest.getByRole("button", { name: "다시 시도" })).toBeTruthy()
    await eventually(() => region(card, "구독 슬롯").getByText("슬롯 3/41"))
    expect(region(card, "구독 슬롯").queryByRole("alert")).toBeNull()
    expect(region(card, "WebSocket 연결").queryByRole("alert")).toBeNull()
    await eventually(() => region(card, "라우팅").getByText("수동 2 · 관심 1 · 전략 우선 3"))
  })

  it("«다시 시도» 는 실패한 줄만 다시 요청한다", async () => {
    let failing = true
    const { main, fetchMock } = await openCollector(
      healthRoutes({ [INGEST]: () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(ingestHealthBody())) })
    )
    const card = await findRegion(main, "KIS 소스")
    const ingest = await findRegion(card, "호가 수신")
    await eventually(() => ingest.getByRole("alert"))
    const statusBefore = getsOf(fetchMock, STATUS)

    failing = false
    await click(ingest.getByRole("button", { name: "다시 시도" }))

    await eventually(() => ingest.getByText("1200"))
    expect(getsOf(fetchMock, STATUS)).toBe(statusBefore)
  })

  it("구독 상태 실패는 구독 슬롯·라우팅 줄이 에러, WebSocket 연결·호가 수신은 정상", async () => {
    const { main } = await openCollector(healthRoutes({ [STATUS]: () => jsonResponse(apiErrorBody(500, "X"), 500) }))
    const card = await findRegion(main, "KIS 소스")

    await eventually(() => region(card, "구독 슬롯").getByRole("alert"))

    await eventually(() => region(card, "라우팅").getByRole("alert"))
    await eventually(() => region(card, "호가 수신").getByText("1200"))
    expect(region(card, "WebSocket 연결").queryByRole("alert")).toBeNull()
  })

  it("라우팅 한 모드가 오류 상태(status≠ok)를 주면 그 모드 줄만 에러", async () => {
    const { main } = await openCollector(
      healthRoutes({
        [ROUTING]: (url) =>
          jsonResponse(url.includes("mode=live") ? routingStatusBody("live", {}, "internal_error") : routingStatusBody("paper", { manual: 2, favorites: 1, strategy: 3 })),
      })
    )
    const card = await findRegion(main, "KIS 소스")
    const routing = await findRegion(card, "라우팅")

    await eventually(() => routing.getByText("수동 2 · 관심 1 · 전략 우선 3"))

    await eventually(() => within(routing.getByRole("group", { name: "live" })).getByRole("alert"))
    expect(within(routing.getByRole("group", { name: "paper" })).queryByRole("alert")).toBeNull()
  })

  it("갱신이 실패해도 받아 둔 값은 남고 오류 줄과 «마지막 갱신» 이 위에 붙는다", async () => {
    let failing = false
    const { main } = await openCollector(
      healthRoutes({ [INGEST]: () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(ingestHealthBody())) })
    )
    const card = await findRegion(main, "KIS 소스")
    const ingest = await findRegion(card, "호가 수신")
    await eventually(() => ingest.getByText("1200"))

    failing = true
    await click(main.getByRole("button", { name: "새로 고침" }))

    await eventually(() => ingest.getByRole("alert"))
    expect(ingest.getByText("1200")).toBeTruthy()
    expect(ingest.getByText(/마지막 갱신 .* 기준/)).toBeTruthy()
  })
})

describe("갱신(30초 폴링 + «새로 고침»)", () => {
  it("30초마다 호가 수신 상태를 다시 요청한다", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
    const { main, fetchMock } = await openCollector()
    const card = await findRegion(main, "KIS 소스")
    await eventually(() => region(card, "호가 수신").getByText("1200"))
    const before = getsOf(fetchMock, INGEST)

    await act(async () => {
      vi.advanceTimersByTime(30_000)
    })

    await eventually(() => expect(getsOf(fetchMock, INGEST)).toBe(before + 1))
  })

  it("«새로 고침» 은 네 줄을 모두 다시 요청한다", async () => {
    const { main, fetchMock } = await openCollector()
    const card = await findRegion(main, "KIS 소스")
    await eventually(() => region(card, "호가 수신").getByText("1200"))
    const before = {
      status: getsOf(fetchMock, STATUS),
      ws: getsOf(fetchMock, WS_HEALTH),
      routing: getsOf(fetchMock, ROUTING),
      ingest: getsOf(fetchMock, INGEST),
    }

    await click(main.getByRole("button", { name: "새로 고침" }))

    await eventually(() => {
      expect(getsOf(fetchMock, STATUS)).toBeGreaterThan(before.status)
      expect(getsOf(fetchMock, WS_HEALTH)).toBeGreaterThan(before.ws)
      expect(getsOf(fetchMock, ROUTING)).toBeGreaterThan(before.routing)
      expect(getsOf(fetchMock, INGEST)).toBeGreaterThan(before.ingest)
    })
  })

  it("받아 둔 값이 하나도 없으면 «마지막 갱신 -»", async () => {
    const pending = deferredResponse()
    const { main } = await openCollector(
      healthRoutes({
        [STATUS]: () => pending.promise,
        [WS_HEALTH]: () => pending.promise,
        [INGEST]: () => pending.promise,
      })
    )

    expect(main.getByText("마지막 갱신 -")).toBeTruthy()
  })
})

describe("마지막 갱신 시각: 받아 둔 값 중 가장 최근(시계를 고정해 값 자체를 비교)", () => {
  const T1 = new Date("2026-11-15T01:02:03Z")
  const T2 = new Date("2026-11-15T01:12:09Z")
  const at = (time: Date) => `마지막 갱신 ${formatLocalDateTime(time.toISOString())}`

  async function openAt(time: Date, responses: Responses = healthRoutes()) {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(time)
    const app = await openCollector(responses)
    const card = await findRegion(app.main, "KIS 소스")
    await eventually(() => region(card, "호가 수신").getByText("1200"))
    await eventually(() => region(card, "라우팅").getByText("수동 2 · 관심 1 · 전략 우선 3"))
    return app
  }

  it("값을 받은 시각을 보인다(«-» 가 아니라 실제 시각)", async () => {
    const { main } = await openAt(T1)

    expect(main.getByText(at(T1))).toBeTruthy()
    expect(main.queryByText("마지막 갱신 -")).toBeNull()
  })

  it("새로 고침이 성공한 줄이 있으면 그 최근 시각으로 바뀐다(한 줄이 실패해도)", async () => {
    let wsFails = false
    const { main } = await openAt(
      T1,
      healthRoutes({ [WS_HEALTH]: () => (wsFails ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(wsHealthModes({ mode: "paper", status: "CONNECTED" }))) })
    )
    vi.setSystemTime(T2)
    wsFails = true

    await click(main.getByRole("button", { name: "새로 고침" }))

    await eventually(() => main.getByText(at(T2)))
  })

  it("모든 줄의 갱신이 실패하면 받아 둔 값의 시각(옛 시각)이 그대로다", async () => {
    let failing = false
    const fail = () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : null)
    const { main } = await openAt(
      T1,
      healthRoutes({
        [STATUS]: () => fail() ?? jsonResponse(subscriptionStatusModes(3, 41, { mode: "paper", connectionStatus: "CONNECTED" })),
        [WS_HEALTH]: () => fail() ?? jsonResponse(wsHealthModes({ mode: "paper", status: "CONNECTED" })),
        [ROUTING]: () => fail() ?? jsonResponse(routingStatusBody("paper", { manual: 2, favorites: 1, strategy: 3 })),
        [INGEST]: () => fail() ?? jsonResponse(ingestHealthBody()),
      })
    )
    vi.setSystemTime(T2)
    failing = true

    await click(main.getByRole("button", { name: "새로 고침" }))

    const card = await findRegion(main, "KIS 소스")
    await eventually(() => region(card, "호가 수신").getByRole("alert"))
    expect(main.getByText(at(T1))).toBeTruthy()
    expect(main.queryByText(at(T2))).toBeNull()
  })
})

describe("4상태 빈칸: WebSocket 연결·구독 슬롯·라우팅 줄(P10)", () => {
  const noModes = () => subscriptionStatusModes(0, 41)

  it("WebSocket 연결 줄: 로딩은 자리 표시, 빈 보고는 «보고된 연결이 없습니다»", async () => {
    const pending = deferredResponse()
    const loading = await openCollector(healthRoutes({ [WS_HEALTH]: () => pending.promise }))
    const ws = await findRegion(await findRegion(loading.main, "KIS 소스"), "WebSocket 연결")
    expect(ws.getByRole("status")).toBeTruthy()
    await cleanup()

    const empty = await openCollector(healthRoutes({ [WS_HEALTH]: "[]" }))
    const wsEmpty = await findRegion(await findRegion(empty.main, "KIS 소스"), "WebSocket 연결")
    await eventually(() => wsEmpty.getByText("보고된 연결이 없습니다"))
  })

  it("WebSocket 연결 줄: 실패는 그 줄만 에러, «다시 시도» 는 그 줄 요청만 다시 보낸다", async () => {
    let failing = true
    const { main, fetchMock } = await openCollector(
      healthRoutes({ [WS_HEALTH]: () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(wsHealthModes({ mode: "paper", status: "CONNECTED" }))) })
    )
    const card = await findRegion(main, "KIS 소스")
    const ws = await findRegion(card, "WebSocket 연결")
    await eventually(() => ws.getByRole("alert"))
    await eventually(() => region(card, "구독 슬롯").getByText("슬롯 3/41"))
    expect(region(card, "구독 슬롯").queryByRole("alert")).toBeNull()
    const ingestBefore = getsOf(fetchMock, INGEST)

    failing = false
    await click(ws.getByRole("button", { name: "다시 시도" }))

    await eventually(() => ws.getByRole("group", { name: "paper" }))
    expect(getsOf(fetchMock, INGEST)).toBe(ingestBefore)
  })

  it("구독 슬롯 줄: 로딩은 자리 표시, 모드가 없으면 «보고된 모드가 없습니다»", async () => {
    const pending = deferredResponse()
    const loading = await openCollector(healthRoutes({ [STATUS]: () => pending.promise }))
    const slots = await findRegion(await findRegion(loading.main, "KIS 소스"), "구독 슬롯")
    expect(slots.getByRole("status")).toBeTruthy()
    await cleanup()

    const empty = await openCollector(healthRoutes({ [STATUS]: noModes() }))
    const slotsEmpty = await findRegion(await findRegion(empty.main, "KIS 소스"), "구독 슬롯")
    await eventually(() => slotsEmpty.getByText("보고된 모드가 없습니다"))
  })

  it("라우팅 줄: 구독 상태를 기다리는 동안 자리 표시, 모드가 없으면 «보고된 모드가 없습니다»", async () => {
    const pending = deferredResponse()
    const loading = await openCollector(healthRoutes({ [STATUS]: () => pending.promise }))
    const routing = await findRegion(await findRegion(loading.main, "KIS 소스"), "라우팅")
    expect(routing.getByRole("status")).toBeTruthy()
    await cleanup()

    const empty = await openCollector(healthRoutes({ [STATUS]: noModes() }))
    const routingEmpty = await findRegion(await findRegion(empty.main, "KIS 소스"), "라우팅")
    await eventually(() => routingEmpty.getByText("보고된 모드가 없습니다"))
  })

  it("라우팅 줄: 한 모드의 응답을 기다리는 동안 그 모드 줄만 자리 표시(다른 모드는 값)", async () => {
    const pending = deferredResponse()
    const { main } = await openCollector(
      healthRoutes({
        [ROUTING]: (url) => (url.includes("mode=live") ? pending.promise : jsonResponse(routingStatusBody("paper", { manual: 2, favorites: 1, strategy: 3 }))),
      })
    )
    const routing = await findRegion(await findRegion(main, "KIS 소스"), "라우팅")

    await eventually(() => routing.getByText("수동 2 · 관심 1 · 전략 우선 3"))

    expect(within(routing.getByRole("group", { name: "live" })).getByRole("status")).toBeTruthy()
  })
})

describe("접근성·좁은 폭", () => {
  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("위반이 없다(axe-core, 색 대비 제외)", { timeout: 15_000 }, async () => {
    const { main } = await openCollector()
    const card = await findRegion(main, "KIS 소스")
    await eventually(() => region(card, "호가 수신").getByText("1200"))
    await eventually(() => region(card, "라우팅").getByText("수동 2 · 관심 1 · 전략 우선 3"))
    await eventually(() => region(card, "구독 슬롯").getByText("슬롯 3/41"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
