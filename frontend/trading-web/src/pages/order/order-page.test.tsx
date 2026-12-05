import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import { changeText, click, eventually } from "@/test/interact"
import { marketFeatureBody } from "@/test/fixtures/backend-responses"
import { lookUpSymbol, orderRoutes, PRICE_ROUTE } from "@/test/order-screen"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

async function openOrderPage(responses: Responses = orderRoutes()) {
  const app = await renderApp({ path: "/orders", responses })
  return { ...app, main: within(app.view.getByRole("main")) }
}

const headerRegion = (main: ReturnType<typeof within>) =>
  within(main.getByRole("region", { name: "종목 헤더" }))

describe("주문 화면 구성(v3 §6)", () => {
  it("제목 아래에 종목 조회 · 종목 헤더(조회 뒤) · 주문 폼 · 미체결 주문 순으로 둔다", async () => {
    const { main } = await openOrderPage()
    await eventually(() => main.getByRole("region", { name: "주문 폼" }))

    expect(main.getByRole("heading", { level: 1, name: "주문" })).toBeTruthy()
    expect(main.queryByRole("region", { name: "종목 헤더" })).toBeNull()
    await lookUpSymbol(main)
    await eventually(() => main.getByRole("region", { name: "종목 헤더" }))

    expect(main.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "종목 조회",
      "종목 헤더",
      "주문 폼",
      "미체결 주문",
    ])
  })

  it("v3 §11 «API 대기» 영역(호가·체결 틱·시세 상세·전략 줄·정정·리스크)을 만들지 않는다", async () => {
    const { main } = await openOrderPage()
    await lookUpSymbol(main)
    await eventually(() => headerRegion(main).getByText("현재가"))

    const absent = [
      /전일대비/, /시가/, /고가/, /저가/, /거래량/, /거래대금/, /52주/, /베타/, /섹터/,
      /호가/, /체결 틱/, /최근 체결/, /운영 중인 전략/, /전략 자동 주문/, /정정/, /리스크/,
    ]
    for (const text of absent) expect(main.queryByText(text), String(text)).toBeNull()
  })

  it("계좌가 하나도 없으면 스켈레톤이 끝나고 «계좌 없음» 빈 상태가 된다", async () => {
    const { main } = await openOrderPage({ "/api/v1/accounts": "[]" })

    await eventually(() => main.getByText("계좌 없음"))
    expect(main.queryByRole("status")).toBeNull()
    expect(main.queryByRole("region", { name: "주문 폼" })).toBeNull()
  })
})

describe("종목 조회·종목 헤더(v3 §6-10, EDGE-06)", () => {
  it("조회 전에는 시세를 요청하지 않는다", async () => {
    const { main, fetchMock } = await openOrderPage()
    await eventually(() => main.getByLabelText("종목 검색"))

    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith("/api/market/"))).toBe(false)
  })

  it("목록에서 종목 행을 고르면 현재가와 기준 시각만 보인다", async () => {
    const asOf = new Date(2026, 10, 15, 9, 8, 7).toISOString()
    const { main, fetchMock } = await openOrderPage(
      orderRoutes({ [PRICE_ROUTE]: marketFeatureBody('"71000.5000"', asOf) })
    )

    await lookUpSymbol(main, "005930")

    const header = headerRegion(main)
    await eventually(() => header.getByText("71,000.5000"))
    expect(within(header.getByRole("group", { name: "현재가" })).getByText("71,000.5000")).toBeTruthy()
    expect(within(header.getByRole("group", { name: "기준 시각" })).getByText("2026-11-15 09:08:07")).toBeTruthy()
    expect(header.getByText("005930")).toBeTruthy()
    expect(header.getByText("KOSPI", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(String(fetchMock.mock.calls.find(([url]) => String(url).startsWith("/api/market/"))?.[0])).toBe(
      `${PRICE_ROUTE}?windows=1m`
    )
  })

  it("시세가 없으면(404) 오류가 아니라 «현재가 없음» 으로 보인다", async () => {
    const { main } = await openOrderPage(
      orderRoutes({
        [PRICE_ROUTE]: () => jsonResponse('{"status":404,"error":"Not Found","message":"snapshot"}', 404),
      })
    )

    await lookUpSymbol(main)

    const header = headerRegion(main)
    await eventually(() => header.getByText("현재가 없음"))
    expect(header.queryByRole("alert")).toBeNull()
  })

  it("불러오는 동안은 로딩 표시, 실패하면 «다시 시도» 로 다시 요청한다", async () => {
    const pending = deferredResponse()
    const first = await openOrderPage(orderRoutes({ [PRICE_ROUTE]: () => pending.promise }))
    await lookUpSymbol(first.main)
    await eventually(() => headerRegion(first.main).getByRole("status"))
    await cleanup()

    let calls = 0
    const { main } = await openOrderPage(
      orderRoutes({
        [PRICE_ROUTE]: () => {
          calls += 1
          return calls === 1
            ? jsonResponse('{"status":500,"error":"X","message":"실패"}', 500)
            : jsonResponse(marketFeatureBody())
        },
      })
    )
    await lookUpSymbol(main)
    await eventually(() => headerRegion(main).getByRole("alert"))

    await click(headerRegion(main).getByRole("button", { name: "다시 시도" }))

    await eventually(() => headerRegion(main).getByText("71,000.5000"))
    expect(calls).toBe(2)
  })
})

// devkit:test-change step-4 재리뷰 — 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘겨(단독 통과) 이 describe 의 제한 시간만 15초로, 단언은 그대로
describe("접근성(axe-core, 색 대비 제외)", { timeout: 15_000 }, () => {
  it("주문 화면에 위반이 없다(확인 대화상자를 연 상태 포함)", async () => {
    const app = await openOrderPage()
    await lookUpSymbol(app.main)
    await eventually(() => headerRegion(app.main).getByText("71,000.5000"))
    const options = { rules: { "color-contrast": { enabled: false } } }

    const base = await axe.run(document.body, options)
    expect(base.violations.map((violation) => violation.id)).toEqual([])

    await changeText(app.main.getByLabelText("가격"), "71000")
    await changeText(app.main.getByLabelText("수량"), "10")
    await click(app.main.getByRole("button", { name: "주문 확인" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    const withDialog = await axe.run(document.body, options)
    expect(withDialog.violations.map((violation) => violation.id)).toEqual([])
  })
})
