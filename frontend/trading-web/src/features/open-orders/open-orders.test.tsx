import { within } from "@testing-library/dom"
import axe from "axe-core"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { EXECUTION_EVENT_DATA, orderItem } from "@/test/fixtures/backend-responses"
import { FakeEventSource } from "@/test/fake-event-source"
import { chooseOption, click, eventually } from "@/test/interact"
import {
  deleteCalls,
  openOrderGets,
  ORDERS_ROUTE,
  orderRoutes,
  ordersHandler,
} from "@/test/order-screen"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

const COLUMNS = ["주문번호", "종목", "구분", "유형/조건", "수량", "체결수량", "지정가", "상태", "주문시각", "작업"]
const CREATED_AT = new Date(2026, 10, 15, 10, 20, 30).toISOString()

const pendingOrder = orderItem({ orderId: "7", createdAt: `"${CREATED_AT}"` })
const partialOrder = orderItem({
  orderId: "9",
  orderSide: '"SELL"',
  orderStatus: '"PARTIAL"',
  quantity: "10",
  filledQuantity: "4.5",
  limitPrice: "72000",
  createdAt: `"${CREATED_AT}"`,
})

const routesWith = (pending: string[], partial: string[], overrides: Responses = {}) =>
  orderRoutes({ [ORDERS_ROUTE]: ordersHandler({ pending, partial }), ...overrides })

async function openOpenOrders(responses: Responses = routesWith([pendingOrder], [partialOrder])) {
  const app = await renderApp({ path: "/orders", responses })
  const main = within(app.view.getByRole("main"))
  await eventually(() => main.getByRole("region", { name: "미체결 주문" }))
  return { ...app, main, region: within(main.getByRole("region", { name: "미체결 주문" })) }
}

describe("미체결 표(v3 §6-6·§6-7)", () => {
  it("열 머리가 정의와 같고 출처·전략명 열은 숨긴다", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByRole("table"))
    expect(region.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(COLUMNS)
  })

  it("접수 행을 서버 값 그대로 보이고 최신 주문이 위에 온다", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByRole("table"))
    const rows = region.getAllByRole("row").slice(1)
    expect(rows).toHaveLength(2)
    const cells = within(rows[1]).getAllByRole("cell")
    expect(cells.map((cell) => cell.textContent)).toEqual([
      "7",
      "005930",
      "매수",
      "지정가 · DAY",
      "10",
      "0",
      "71,000.5000",
      "접수",
      "2026-11-15 10:20:30",
      "취소",
    ])
    expect(within(rows[0]).getAllByRole("cell")[0].textContent).toBe("9")
  })

  it("매수·매도는 글자와 별도 tone 으로 구분한다(RULE-05)", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByRole("table"))
    expect(region.getByText("매수").className).toContain("text-tone-buy")
    expect(region.getByText("매도").className).toContain("text-tone-sell")
  })

  it("부분 체결 행은 진행 막대(정수 %)와 «남은 수량 N» 을 보인다", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByRole("table"))
    const row = region.getByRole("row", { name: /부분 체결/ })
    const bar = within(row).getByRole("progressbar", { name: "체결 진행률" })
    expect(bar.getAttribute("aria-valuenow")).toBe("45")
    expect(within(row).getByText("남은 수량 5.5")).toBeTruthy()
    expect(within(region.getByRole("row", { name: /접수/ })).queryByRole("progressbar")).toBeNull()
  })

  it("«미체결 N건» 과 «5초마다 자동 갱신» 문구를 보인다", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByText("미체결 2건"))
    expect(region.getByText("5초마다 자동 갱신")).toBeTruthy()
  })

  it("좁은 폭 대비: 가로 스크롤 틀 + 첫 열 고정, 열은 줄지 않는다(EDGE-09)", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByRole("table"))
    const container = region.getByRole("table").closest("[data-slot='table-container']")
    expect(container?.className).toContain("overflow-x-auto")
    const headers = region.getAllByRole("columnheader")
    expect(headers[0].className).toContain("sticky")
    expect(headers).toHaveLength(COLUMNS.length)
  })

  it("정정 버튼은 없고 «취소» 만 있다(§11 API 대기)", async () => {
    const { region } = await openOpenOrders()

    await eventually(() => region.getByRole("table"))
    expect(region.queryByText(/정정/)).toBeNull()
    expect(region.getAllByRole("button").map((button) => button.textContent)).toEqual(["취소", "취소"])
  })
})

describe("미체결 표 — 4상태", () => {
  it("불러오는 동안은 제목을 두고 로딩 표시만 보인다", async () => {
    const pending = deferredResponse()
    const { region } = await openOpenOrders(
      orderRoutes({ [ORDERS_ROUTE]: () => pending.promise })
    )

    expect(region.getByRole("status")).toBeTruthy()
    expect(region.queryByRole("table")).toBeNull()
  })

  it("미체결이 없으면 빈 상태 문구를 보인다", async () => {
    const { region } = await openOpenOrders(routesWith([], []))

    await eventually(() => region.getByText("미체결 주문이 없습니다"))
  })

  it("요청이 실패하면 오류와 «다시 시도» 를 보이고 누르면 다시 요청한다", async () => {
    let calls = 0
    const { region } = await openOpenOrders(
      orderRoutes({
        [ORDERS_ROUTE]: () => {
          calls += 1
          return calls <= 2
            ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
            : jsonResponse(`[${pendingOrder}]`)
        },
      })
    )
    await eventually(() => region.getByRole("alert"))

    await click(region.getByRole("button", { name: "다시 시도" }))

    await eventually(() => region.getByRole("table"))
  })
})

describe("갱신: 5초 폴링 + 체결 SSE(FLAG-07·EDGE-02)", () => {
  it("5초마다 상태별 목록을 다시 요청한다", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
    const { region, fetchMock } = await openOpenOrders()
    await eventually(() => region.getByRole("table"))
    const before = openOrderGets(fetchMock)

    await act(async () => {
      vi.advanceTimersByTime(5000)
    })

    await eventually(() => expect(openOrderGets(fetchMock)).toBe(before + 2))
  })

  it("체결 SSE 가 오면 바로 다시 요청한다(무효화)", async () => {
    const { region, fetchMock } = await openOpenOrders()
    await eventually(() => region.getByRole("table"))
    const before = openOrderGets(fetchMock)

    await act(async () => {
      FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA)
    })

    await eventually(() => expect(openOrderGets(fetchMock)).toBe(before + 2))
  })
})

describe("폴링 실패 때 받아 둔 표 유지(L13·L14)", () => {
  it("갱신이 실패해도 받아 둔 표와 «미체결 N건» 을 남기고 위에 오류 줄과 «마지막 갱신 기준» 을 보인다", async () => {
    let failing = false
    const { region } = await openOpenOrders(
      orderRoutes({
        [ORDERS_ROUTE]: (url) =>
          failing
            ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
            : jsonResponse(`[${url.includes("PARTIAL") ? partialOrder : pendingOrder}]`),
      })
    )
    await eventually(() => region.getByRole("table"))
    failing = true

    await act(async () => {
      FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA)
    })

    await eventually(() => region.getByRole("alert"))
    expect(region.getByRole("table")).toBeTruthy()
    expect(region.getByText("미체결 2건")).toBeTruthy()
    expect(region.getByText(/마지막 갱신 \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} 기준/)).toBeTruthy()
  })
})

describe("주문 취소(RULE-07)", () => {
  const cancelDialog = (app: Awaited<ReturnType<typeof openOpenOrders>>) =>
    within(app.body.getByRole("alertdialog"))

  it("확인 없이는 DELETE 가 0건이고 «닫기» 로 닫아도 0건이다", async () => {
    const app = await openOpenOrders()
    await eventually(() => app.region.getByRole("table"))

    await click(app.region.getByRole("button", { name: "주문 7 취소" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    expect(deleteCalls(app.fetchMock)).toHaveLength(0)
    expect(cancelDialog(app).getByText(/주문 번호 7/)).toBeTruthy()

    await click(cancelDialog(app).getByRole("button", { name: "닫기" }))

    await eventually(() => expect(app.body.queryByRole("alertdialog")).toBeNull())
    expect(deleteCalls(app.fetchMock)).toHaveLength(0)
  })

  it("확인하면 DELETE 한 건을 보내고 연타해도 한 건이며 성공하면 목록을 다시 받는다", async () => {
    const pending = deferredResponse()
    const app = await openOpenOrders(
      routesWith([pendingOrder], [], {
        [`${ORDERS_ROUTE}/7`]: () => pending.promise,
      })
    )
    await eventually(() => app.region.getByRole("table"))
    await click(app.region.getByRole("button", { name: "주문 7 취소" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    const before = openOrderGets(app.fetchMock)

    await click(cancelDialog(app).getByRole("button", { name: "주문 취소하기" }))
    await eventually(() => cancelDialog(app).getByRole("button", { name: "취소 중…" }))
    const running = cancelDialog(app).getByRole("button", { name: "취소 중…" }) as HTMLButtonElement
    await click(running)

    expect(running.disabled).toBe(true)
    expect(deleteCalls(app.fetchMock)).toHaveLength(1)
    expect(String(deleteCalls(app.fetchMock)[0][0])).toBe(`${ORDERS_ROUTE}/7`)

    pending.resolve(jsonResponse("", 204))
    await eventually(() => expect(app.body.queryByRole("alertdialog")).toBeNull())
    await eventually(() => expect(openOrderGets(app.fetchMock)).toBeGreaterThan(before))
  })

  it("취소가 실패하면 오류를 보이고 목록은 그대로다", async () => {
    const app = await openOpenOrders(
      routesWith([pendingOrder], [], {
        [`${ORDERS_ROUTE}/7`]: () => jsonResponse('{"status":409,"code":"X","message":"이미 체결"}', 409),
      })
    )
    await eventually(() => app.region.getByRole("table"))
    await click(app.region.getByRole("button", { name: "주문 7 취소" }))
    await eventually(() => app.body.getByRole("alertdialog"))

    await click(cancelDialog(app).getByRole("button", { name: "주문 취소하기" }))

    await eventually(() => cancelDialog(app).getByRole("alert"))
    expect(cancelDialog(app).getByText("다른 요청과 충돌했습니다. 새로 고친 뒤 다시 시도해 주세요.")).toBeTruthy()
    // 열린 대화상자가 뒤 화면을 가리므로(aria-hidden) 목록이 그대로인지는 글자로 본다
    expect(app.region.getByText("005930")).toBeTruthy()
  })
})

describe("계좌 전환(EDGE-03)", () => {
  it("옛 계좌의 늦은 미체결 응답이 새 계좌 화면을 덮지 않는다", async () => {
    const oldAccountOrders = deferredResponse()
    const app = await openOpenOrders(
      orderRoutes({
        [ORDERS_ROUTE]: () => oldAccountOrders.promise,
        "/api/v1/accounts/2/orders": ordersHandler({
          pending: [orderItem({ orderId: "31", ticker: '"000660"' })],
        }),
      })
    )
    const header = within(app.view.getByRole("banner"))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))

    // 계좌가 바뀌면 영역이 새로 그려지므로 매번 다시 찾는다
    const region = () => within(app.main.getByRole("region", { name: "미체결 주문" }))
    await chooseOption(header.getByRole("combobox", { name: "계좌" }), "2")
    await eventually(() => region().getByText("000660"))
    oldAccountOrders.resolve(jsonResponse(`[${orderItem({ orderId: "7", ticker: '"005930"' })}]`))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(region().queryByText("005930")).toBeNull()
    expect(region().getByText("000660")).toBeTruthy()
  })
})

// devkit:test-change step-4 재리뷰 — 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘겨(단독 통과) 이 describe 의 제한 시간만 15초로, 단언은 그대로
describe("접근성(axe-core, 색 대비 제외)", { timeout: 15_000 }, () => {
  const runAxe = () => axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

  it("미체결 표(부분 체결 진행 막대 포함)에 위반이 없다", async () => {
    const { region } = await openOpenOrders()
    await eventually(() => region.getByRole("table"))

    const result = await runAxe()

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })

  it("취소 확인 대화상자를 연 상태에도 위반이 없다", async () => {
    const app = await openOpenOrders()
    await eventually(() => app.region.getByRole("table"))
    await click(app.region.getByRole("button", { name: "주문 7 취소" }))
    await eventually(() => app.body.getByRole("alertdialog"))

    const result = await runAxe()

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
