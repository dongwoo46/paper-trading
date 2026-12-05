import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import { krSymbol } from "@/test/fixtures/backend-responses"
import { changeText, click, eventually } from "@/test/interact"
import {
  CATALOG_SYMBOLS_ROUTE,
  DEFAULT_KR_SYMBOLS,
  KR_SYMBOLS_ROUTE,
  krSymbolsHandler,
  lookUpSymbol,
  orderRoutes,
  PRICE_ROUTE,
  postedBodies,
} from "@/test/order-screen"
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
  const main = within(app.view.getByRole("main"))
  await eventually(() => main.getByRole("region", { name: "종목 조회" }))
  return { ...app, main, picker: within(main.getByRole("region", { name: "종목 조회" })) }
}

const symbolCalls = (fetchMock: { mock: { calls: unknown[][] } }, route: string) =>
  fetchMock.mock.calls.filter(([url]) => String(url).startsWith(route))

describe("종목 목록 선택(L2) — 국내", () => {
  it("국내 탭이 기본이고 서버 목록 앞부분이 이름·코드·시장이 든 행으로 보인다", async () => {
    const { picker } = await openOrderPage()

    await eventually(() => picker.getByRole("button", { name: "삼성전자 005930 KOSPI" }))

    expect(picker.getByRole("tab", { name: "국내" }).getAttribute("aria-selected")).toBe("true")
    expect(picker.getByRole("tab", { name: "해외" }).getAttribute("aria-selected")).toBe("false")
    expect(picker.getByRole("button", { name: "카카오 035720 KOSDAQ" })).toBeTruthy()
    expect(picker.getAllByRole("button", { name: /\d{6}/ })).toHaveLength(DEFAULT_KR_SYMBOLS.length)
  })

  it("직접 입력으로 주문 대상을 정할 길이 없다(종목 코드 칸·시장 선택·«종목 조회» 버튼 없음)", async () => {
    const { picker } = await openOrderPage()
    await eventually(() => picker.getByRole("button", { name: /005930/ }))

    expect(picker.queryByLabelText("종목 코드")).toBeNull()
    expect(picker.queryByLabelText("시장")).toBeNull()
    expect(picker.queryByRole("button", { name: "종목 조회" })).toBeNull()
  })

  it("검색칸은 목록만 좁히고(서버에 query 로 요청), 글자를 쳐도 주문 대상은 정해지지 않는다", async () => {
    const { main, picker, fetchMock } = await openOrderPage()
    await eventually(() => picker.getByRole("button", { name: /005930/ }))

    await changeText(picker.getByLabelText("종목 검색"), "하이닉스")

    await eventually(() => expect(picker.queryByRole("button", { name: /005930/ })).toBeNull())
    expect(picker.getByRole("button", { name: "SK하이닉스 000660 KOSPI" })).toBeTruthy()
    const queries = symbolCalls(fetchMock, KR_SYMBOLS_ROUTE).map(([url]) => new URL(String(url), "http://h").searchParams.get("query"))
    expect(queries).toContain("하이닉스")
    expect(main.queryByRole("region", { name: "종목 헤더" })).toBeNull()
    expect(main.getByText("종목을 먼저 조회하세요")).toBeTruthy()
  })

  it("행을 누르면 그 행의 종목·시장이 주문 대상이 되어 종목 헤더와 시세 요청이 생기고, 선택 행이 표시된다", async () => {
    const { main, picker, fetchMock } = await openOrderPage()

    await lookUpSymbol(main, "005930")

    await eventually(() => main.getByRole("region", { name: "종목 헤더" }))
    const header = within(main.getByRole("region", { name: "종목 헤더" }))
    expect(header.getByText("005930")).toBeTruthy()
    expect(header.getByText("KOSPI")).toBeTruthy()
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith(PRICE_ROUTE))).toBe(true)
    expect(picker.getByRole("button", { name: /005930/ }).getAttribute("aria-pressed")).toBe("true")
    expect(picker.getByRole("button", { name: /000660/ }).getAttribute("aria-pressed")).toBe("false")
  })

  it("시장은 행에서 정해진다: KOSDAQ 행을 고르면 주문 POST 의 종목·시장이 그 행 그대로다", async () => {
    const app = await openOrderPage(orderRoutes({ "/api/market/features/035720": "[]" }))
    await lookUpSymbol(app.main, "035720")
    const form = within(app.main.getByRole("region", { name: "주문 폼" }))
    await eventually(() => expect((form.getByLabelText("수량") as HTMLInputElement).disabled).toBe(false))
    await changeText(form.getByLabelText("가격"), "1000")
    await changeText(form.getByLabelText("수량"), "3")
    await click(form.getByRole("button", { name: "주문 확인" }))
    await eventually(() => app.body.getByRole("alertdialog"))

    await click(within(app.body.getByRole("alertdialog")).getByRole("button", { name: "주문 접수" }))

    await eventually(() => expect(postedBodies(app.fetchMock)).toHaveLength(1))
    expect(postedBodies(app.fetchMock)[0]).toMatchObject({ ticker: "035720", marketType: "KOSDAQ" })
  })

  it("목록에 없는 종목은 고를 수 없다: 검색 결과가 없으면 빈 상태 문구만 나온다", async () => {
    const { main, picker } = await openOrderPage()
    await eventually(() => picker.getByRole("button", { name: /005930/ }))

    await changeText(picker.getByLabelText("종목 검색"), "없는종목")

    await eventually(() => picker.getByText("검색 결과가 없습니다"))
    expect(picker.queryAllByRole("button", { name: /\d{6}/ })).toHaveLength(0)
    expect(main.queryByRole("region", { name: "종목 헤더" })).toBeNull()
  })

  it("주문 시장으로 옮길 수 없는 국내 시장 값의 행은 선택할 수 없다", async () => {
    const { main, picker } = await openOrderPage(
      orderRoutes({ [KR_SYMBOLS_ROUTE]: () => jsonResponse(`[${krSymbol("111111", "코넥스종목", "KONEX")}]`) })
    )
    await eventually(() => picker.getByRole("button", { name: /111111/ }))

    const row = picker.getByRole("button", { name: /111111/ }) as HTMLButtonElement
    await click(row)

    expect(row.disabled).toBe(true)
    expect(main.queryByRole("region", { name: "종목 헤더" })).toBeNull()
  })
})

describe("종목 목록 선택(L2) — 해외", () => {
  it("해외 탭으로 바꾸면 카탈로그 등록 종목을 요청해 행으로 보인다", async () => {
    const { picker, fetchMock } = await openOrderPage()
    await eventually(() => picker.getByRole("button", { name: /005930/ }))

    await click(picker.getByRole("tab", { name: "해외" }))

    await eventually(() => picker.getByRole("button", { name: /AAPL/ }))
    expect(picker.getByRole("tab", { name: "해외" }).getAttribute("aria-selected")).toBe("true")
    expect(picker.queryByRole("button", { name: /005930/ })).toBeNull()
    const params = new URL(String(symbolCalls(fetchMock, CATALOG_SYMBOLS_ROUTE)[0][0]), "http://h").searchParams
    expect(params.get("status")).toBe("all")
  })

  it("카탈로그가 주문 시장(NASDAQ·NYSE)을 주지 않아 해외 행은 선택할 수 없고 이유를 보인다(시장 추측 금지)", async () => {
    const { main, picker } = await openOrderPage()
    await click(picker.getByRole("tab", { name: "해외" }))
    await eventually(() => picker.getByRole("button", { name: /AAPL/ }))

    const row = picker.getByRole("button", { name: /AAPL/ }) as HTMLButtonElement
    await click(row)

    expect(row.disabled).toBe(true)
    expect(picker.getByText(/거래소\(NASDAQ·NYSE\)를 알 수 없어 지금은 선택할 수 없습니다/)).toBeTruthy()
    expect(main.queryByRole("region", { name: "종목 헤더" })).toBeNull()
  })
})

describe("종목 목록 4상태(L2)", () => {
  it("불러오는 동안 로딩 상태, 실패하면 오류와 «다시 시도» 로 다시 요청한다", async () => {
    let calls = 0
    const pending = deferredResponse()
    const { picker, fetchMock } = await openOrderPage(
      orderRoutes({
        [KR_SYMBOLS_ROUTE]: (url, init) => {
          calls += 1
          if (calls === 1) return pending.promise
          return calls === 2 ? jsonResponse("", 500) : krSymbolsHandler()(url, init)
        },
      })
    )

    expect(picker.getByText("불러오는 중")).toBeTruthy()
    pending.resolve(jsonResponse("", 500))
    await eventually(() => picker.getByRole("alert"))
    const before = symbolCalls(fetchMock, KR_SYMBOLS_ROUTE).length

    await click(picker.getByRole("button", { name: "다시 시도" }))

    await eventually(() => expect(symbolCalls(fetchMock, KR_SYMBOLS_ROUTE).length).toBeGreaterThan(before))
  })

  it("목록이 상한(200건)에 닿으면 검색으로 좁히라는 안내를 보인다", async () => {
    const rows: [string, string, string][] = Array.from({ length: 200 }, (_, index) => [
      String(100000 + index),
      `종목${index}`,
      "KOSPI",
    ])
    const { picker } = await openOrderPage(orderRoutes({ [KR_SYMBOLS_ROUTE]: krSymbolsHandler(rows) }))

    await eventually(() => picker.getByText(/앞부분 200건/))
  })
})

describe("접근성(axe-core, 색 대비 제외)", () => {
  it("종목 목록 영역에 위반이 없다", async () => {
    const { picker } = await openOrderPage()
    await eventually(() => picker.getByRole("button", { name: /005930/ }))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
