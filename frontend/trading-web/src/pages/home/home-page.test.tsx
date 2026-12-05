import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_LOCAL,
  dailyBalance,
  listBody,
  orderItem,
  subscriptionStatusBody,
  wsHealthBody,
} from "@/test/fixtures/backend-responses"
import { click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>
type Scope = ReturnType<typeof within>

const ORDERS = "/api/v1/accounts/1/orders"
const DAILY_BALANCES = "/api/accounts/1/daily-balances"

/** 상태별 미체결 목록: PENDING 2건 + PARTIAL 1건 */
const ordersByStatus: RouteHandler = (url) =>
  jsonResponse(
    url.includes("status=PENDING")
      ? listBody(orderItem({ orderId: "7" }), orderItem({ orderId: "8" }))
      : listBody(orderItem({ orderId: "9", orderStatus: '"PARTIAL"', filledQuantity: "4" }))
  )

const homeRoutes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts/1": ACCOUNT_LOCAL,
  [ORDERS]: ordersByStatus,
  [DAILY_BALANCES]: listBody(
    dailyBalance({ businessDate: '"2026-11-13"', totalAssetValue: "1500000" }),
    dailyBalance()
  ),
  ...overrides,
})

async function openHome(responses: Responses = homeRoutes(), storage = {}) {
  const app = await renderApp({ path: "/", responses, storage })
  const main = within(app.view.getByRole("main"))
  return { ...app, main }
}

const region = (main: Scope, name: string) => within(main.getByRole("region", { name }))

async function findRegion(main: Scope, name: string) {
  await eventually(() => main.getByRole("region", { name }))
  return region(main, name)
}

const getsOf = (fetchMock: ReturnType<typeof vi.fn>, route: string) =>
  fetchMock.mock.calls.filter(
    ([url, init]) => String(url).split("?")[0] === route && (init?.method ?? "GET") === "GET"
  )

describe("영역·문구(v3 §4, §11 뺀 영역 부재)", () => {
  it("제목과 영역 세 개(핵심 지표·연동·수집 상태·자산 추이)가 있다", async () => {
    const { main } = await openHome()

    expect(main.getByRole("heading", { level: 1, name: "홈" })).toBeTruthy()
    for (const name of ["핵심 지표", "연동·수집 상태", "자산 추이"]) {
      await findRegion(main, name)
    }
  })

  it("뺀 영역은 렌더되지 않는다: 시장 지수·누적/오늘 손익·현금 비중·오늘 체결 건수·최근 체결·알림·전략·관심 종목·승인", async () => {
    const { main } = await openHome()
    const kpi = await findRegion(main, "핵심 지표")
    await eventually(() => kpi.getByText("2026-11-14 기준"))

    expect(main.queryByText(/시장 지수|KOSPI 지수|누적 손익|오늘 손익|현금 비중|오늘 체결|최근 체결|알림|전략|관심 종목|승인/)).toBeNull()
    expect(kpi.queryByRole("group", { name: /손익|비중|오늘 체결/ })).toBeNull()
  })
})

describe("핵심 지표 영역(v3 §4 B, DEC-06)", () => {
  it("총자산은 일별 잔고 기준일 최댓값 행 값 + «YYYY-MM-DD 기준», 예수금은 계좌 서버 값, 미체결 주문 수는 PENDING·PARTIAL 응답 개수다", async () => {
    const { main } = await openHome()

    const kpi = await findRegion(main, "핵심 지표")
    await eventually(() => kpi.getByText("2026-11-14 기준"))
    expect(within(kpi.getByRole("group", { name: "총자산" })).getByText("1,610,000.5원")).toBeTruthy()
    expect(within(kpi.getByRole("group", { name: "예수금" })).getByText("1,000,000원")).toBeTruthy()
    expect(within(kpi.getByRole("group", { name: "미체결 주문 수" })).getByText("3")).toBeTruthy()
  })

  it("미체결 주문 수는 상태별로 PENDING·PARTIAL 두 번 요청한 결과다", async () => {
    const { main, fetchMock } = await openHome()
    const kpi = await findRegion(main, "핵심 지표")
    await eventually(() => within(kpi.getByRole("group", { name: "미체결 주문 수" })).getByText("3"))

    const statuses = getsOf(fetchMock, ORDERS).map(([url]) => new URL(String(url), "http://host").searchParams.get("status"))
    expect(statuses.sort()).toEqual(["PARTIAL", "PENDING"])
  })

  it("일별 잔고가 없으면 총자산은 «-» 와 빈 상태 문구(기준일 없음)이고 예수금·미체결은 그대로 보인다", async () => {
    const { main } = await openHome(homeRoutes({ [DAILY_BALANCES]: "[]" }))

    const kpi = await findRegion(main, "핵심 지표")
    await eventually(() => kpi.getByText("일별 잔고가 없어 표시할 수 없습니다"))
    expect(within(kpi.getByRole("group", { name: "총자산" })).getByText("-")).toBeTruthy()
    expect(kpi.queryByText(/기준$/)).toBeNull()
    expect(within(kpi.getByRole("group", { name: "예수금" })).getByText("1,000,000원")).toBeTruthy()
    expect(within(kpi.getByRole("group", { name: "미체결 주문 수" })).getByText("3")).toBeTruthy()
  })

  it("미체결이 없으면 0", async () => {
    const { main } = await openHome(homeRoutes({ [ORDERS]: "[]" }))

    const kpi = await findRegion(main, "핵심 지표")

    await eventually(() => within(kpi.getByRole("group", { name: "미체결 주문 수" })).getByText("0"))
  })

  it("불러오는 동안은 제목과 로딩 표시만 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openHome(homeRoutes({ [ORDERS]: () => pending.promise }))

    const kpi = await findRegion(main, "핵심 지표")

    expect(kpi.getByRole("status")).toBeTruthy()
    expect(kpi.queryByRole("group", { name: "총자산" })).toBeNull()
  })

  it("한 요청이 실패하면 영역 오류와 «다시 시도» 가 뜨고, 누르면 실패한 요청만 다시 보낸다", async () => {
    let orderCalls = 0
    const { main, fetchMock } = await openHome(
      homeRoutes({
        [ORDERS]: (url, init) => {
          orderCalls += 1
          return orderCalls <= 2 ? jsonResponse("{}", 500) : ordersByStatus(url, init)
        },
      })
    )
    const kpi = await findRegion(main, "핵심 지표")
    await eventually(() => kpi.getByRole("alert"))
    const dailyBefore = getsOf(fetchMock, DAILY_BALANCES).length

    await click(kpi.getByRole("button", { name: "다시 시도" }))

    await eventually(() => within(kpi.getByRole("group", { name: "미체결 주문 수" })).getByText("3"))
    expect(getsOf(fetchMock, DAILY_BALANCES)).toHaveLength(dailyBefore)
  })
})

describe("연동·수집 상태 영역(v3 §4 C)", () => {
  it("KIS 시세 WebSocket 상태와 수집 연결 상태를 한 줄씩 보이고, 각 줄은 해당 화면으로 가는 링크다", async () => {
    const { main } = await openHome(
      homeRoutes({
        "/api/kis/ws/health": wsHealthBody("CONNECTED", "RECONNECTING"),
        "/api/subscriptions/status": subscriptionStatusBody("DISCONNECTED"),
      })
    )

    const status = await findRegion(main, "연동·수집 상태")
    await eventually(() => status.getByText("KIS 시세 WebSocket MODE_0 · 연결됨"))
    expect(status.getByText("KIS 시세 WebSocket MODE_1 · 재연결 중")).toBeTruthy()
    expect(status.getByText("MODE_0 · 끊김")).toBeTruthy()
    expect(status.getByRole("link", { name: "브로커 연동" }).getAttribute("href")).toBe("/broker")
    expect(status.getByRole("link", { name: "수집 현황·구독 관리" }).getAttribute("href")).toBe("/collector")
  })

  it("링크를 누르면 해당 화면(브로커 연동)으로 이동한다", async () => {
    const { main } = await openHome()
    const status = await findRegion(main, "연동·수집 상태")
    await eventually(() => status.getByText("KIS 시세 WebSocket MODE_0 · 연결됨"))

    await click(status.getByRole("link", { name: "브로커 연동" }))

    await eventually(() => main.getByRole("heading", { level: 1, name: "브로커 연동" }))
  })

  it("연결 보고가 없으면 «보고된 연결이 없습니다»(정상으로 단정하지 않음)", async () => {
    const { main } = await openHome(
      homeRoutes({ "/api/kis/ws/health": "[]", "/api/subscriptions/status": subscriptionStatusBody() })
    )

    const status = await findRegion(main, "연동·수집 상태")

    await eventually(() => expect(status.getAllByText("보고된 연결이 없습니다")).toHaveLength(2))
  })

  it("요청이 실패하면 «다시 시도» 가 뜨고 누르면 다시 요청한다", async () => {
    // 셸 내비 점이 같은 쿼리를 먼저 불러 오류 상태로 두므로, 고장 여부를 시험이 정함
    let isFailing = true
    const { main } = await openHome(
      homeRoutes({
        "/api/kis/ws/health": () => (isFailing ? jsonResponse("{}", 500) : jsonResponse(wsHealthBody("CONNECTED"))),
      })
    )
    const status = await findRegion(main, "연동·수집 상태")
    await eventually(() => status.getByRole("alert"))
    isFailing = false

    await click(status.getByRole("button", { name: "다시 시도" }))

    await eventually(() => status.getByText("KIS 시세 WebSocket MODE_0 · 연결됨"))
  })

  it("불러오는 동안은 로딩 표시", async () => {
    const pending = deferredResponse()
    const { main } = await openHome(homeRoutes({ "/api/kis/ws/health": () => pending.promise }))

    const status = await findRegion(main, "연동·수집 상태")

    expect(status.getByRole("status")).toBeTruthy()
  })
})

describe("자산 추이 영역(v3 §4 E, 포트폴리오 B 와 같은 영역)", () => {
  it("곡선과 KOSPI 없음 부분 경고를 보이고 일별 잔고를 핵심 지표와 한 번만 요청한다", async () => {
    const { main, fetchMock } = await openHome()

    const chart = await findRegion(main, "자산 추이")
    await eventually(() => chart.getByRole("img", { name: /자산 추이 그래프/ }))
    expect(chart.getByText("벤치마크(KOSPI) 데이터가 없어 포트폴리오 선만 표시합니다")).toBeTruthy()
    expect(getsOf(fetchMock, DAILY_BALANCES)).toHaveLength(1)
  })

  it("받아 오는 동안은 로딩 표시만 보이고 빈 상태 문구·그래프는 없다", async () => {
    const pending = deferredResponse()
    const { main } = await openHome(homeRoutes({ [DAILY_BALANCES]: () => pending.promise }))

    const chart = await findRegion(main, "자산 추이")

    expect(chart.getByRole("status")).toBeTruthy()
    expect(chart.queryByText("일별 잔고가 없어 표시할 수 없습니다")).toBeNull()
    expect(chart.queryByRole("img")).toBeNull()
  })

  it("일별 잔고가 없으면 빈 상태 문구", async () => {
    const { main } = await openHome(homeRoutes({ [DAILY_BALANCES]: "[]" }))

    const chart = await findRegion(main, "자산 추이")

    await eventually(() => chart.getByText("일별 잔고가 없어 표시할 수 없습니다"))
  })
})

describe("계좌·접근성", () => {
  it("계좌가 없으면 «계좌 없음» 으로 끝나고 계좌별 요청을 보내지 않는다", async () => {
    const { main, fetchMock } = await openHome(homeRoutes({ "/api/v1/accounts": "[]" }))

    await eventually(() => main.getByText("계좌 없음"))
    expect(getsOf(fetchMock, DAILY_BALANCES)).toHaveLength(0)
    expect(getsOf(fetchMock, ORDERS)).toHaveLength(0)
  })

  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("위반이 없다(axe-core, 색 대비 제외)", { timeout: 15_000 }, async () => {
    const { main } = await openHome()
    await eventually(() => region(main, "자산 추이").getByRole("img"))
    await eventually(() => within(region(main, "핵심 지표").getByRole("group", { name: "미체결 주문 수" })).getByText("3"))
    await eventually(() => region(main, "연동·수집 상태").getByText("KIS 시세 WebSocket MODE_0 · 연결됨"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
