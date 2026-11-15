import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_LOCAL,
  dailyBalance,
  listBody,
  position,
} from "@/test/fixtures/backend-responses"
import { changeText, chooseOption, click, eventually } from "@/test/interact"
import { KR_SYMBOLS_ROUTE, krSymbolsHandler, orderRoutes } from "@/test/order-screen"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

const SAMSUNG = position({ evaluationAmount: "710000", quantity: "10", unrealizedPnl: "9995.0000" })
const HYNIX = position({
  ticker: '"000660"',
  quantity: "5",
  orderableQuantity: "5",
  lockedQuantity: "0",
  evaluationAmount: "2000000",
  unrealizedPnl: "-5000",
  returnRate: "-0.0025",
})
const APPLE = position({
  ticker: '"AAPL"',
  marketType: '"NASDAQ"',
  quantity: "1",
  orderableQuantity: "1",
  lockedQuantity: "0",
  currentPrice: "null",
  evaluationAmount: "null",
  unrealizedPnl: "null",
  returnRate: "null",
  priceSource: '"UNKNOWN"',
  priceUpdatedAt: "null",
})

const routes = (positions: string[] = [SAMSUNG, HYNIX, APPLE], overrides: Responses = {}): Responses => ({
  ...orderRoutes(),
  "/api/v1/accounts/1": ACCOUNT_LOCAL,
  "/api/v1/accounts/1/positions": listBody(...positions),
  "/api/accounts/1/daily-balances": listBody(dailyBalance()),
  [KR_SYMBOLS_ROUTE]: krSymbolsHandler(),
  ...overrides,
})

async function openPositions(responses: Responses = routes()) {
  const app = await renderApp({ path: "/accounts", responses })
  const main = within(app.view.getByRole("main"))
  await eventually(() => main.getByRole("region", { name: "포지션" }))
  const region = () => within(main.getByRole("region", { name: "포지션" }))
  await eventually(() => region().getByRole("table"))
  return { ...app, main, region }
}

/** 본문 행의 종목 코드(첫 셀 끝의 코드)를 위에서부터 */
const rowTickers = (region: ReturnType<typeof within>): string[] =>
  region
    .getAllByRole("row")
    .slice(1)
    .map((row: HTMLElement) => /(\d{6}|[A-Z]{4})$/.exec(within(row).getAllByRole("cell")[0].textContent ?? "")?.[1] ?? "")

/** 종목명이 붙은 뒤의 종목 선택 버튼(이름 + 코드) */
async function rowButton(region: () => ReturnType<typeof within>, label: string) {
  await eventually(() => region().getByRole("button", { name: label }))
  return region().getByRole("button", { name: label })
}

const positionGets = (fetchMock: { mock: { calls: unknown[][] } }) =>
  fetchMock.mock.calls.filter(([url, init]) => String(url) === "/api/v1/accounts/1/positions" && ((init as RequestInit | undefined)?.method ?? "GET") === "GET").length

describe("포지션 종목명(L16, 출처 /api/symbols/kr)", () => {
  it("국내 종목은 종목명 + 코드 보조 줄로, 목록에 없는 시장(해외)은 코드만 보인다", async () => {
    const { region } = await openPositions()

    await eventually(() => region().getByText("삼성전자"))

    const [first] = within(region().getByRole("row", { name: /005930/ })).getAllByRole("cell")
    expect(first.textContent).toContain("삼성전자")
    expect(first.textContent).toContain("005930")
    const [apple] = within(region().getByRole("row", { name: /AAPL/ })).getAllByRole("cell")
    expect(apple.textContent).toBe("AAPL")
  })

  it("종목명은 국내 종목 코드로만 조회하고 해외 종목은 조회하지 않는다", async () => {
    const { region, fetchMock } = await openPositions()
    await eventually(() => region().getByText("삼성전자"))

    const queries = fetchMock.mock.calls
      .filter(([url]) => String(url).startsWith(KR_SYMBOLS_ROUTE))
      .map(([url]) => new URL(String(url), "http://h").searchParams.get("query"))
    expect(queries.sort()).toEqual(["000660", "005930"])
  })

  it("종목명 조회가 실패해도 포지션 표는 그대로이고 코드만 보이며 오류 줄을 만들지 않는다", async () => {
    const { region } = await openPositions(routes(undefined, { [KR_SYMBOLS_ROUTE]: () => jsonResponse("", 500) }))

    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(region().getByRole("row", { name: /005930/ })).toBeTruthy()
    expect(region().queryByText("삼성전자")).toBeNull()
    expect(region().queryByRole("alert")).toBeNull()
  })
})

describe("열 정렬(L16, v2 §3-6)", () => {
  it("기본은 평가금액 내림차순이고 값이 없는 행은 맨 아래, 정렬 중인 열 머리에 aria-sort 가 붙는다", async () => {
    const { region } = await openPositions()

    expect(rowTickers(region())).toEqual(["000660", "005930", "AAPL"])
    const head = region().getByRole("columnheader", { name: "평가금액" })
    expect(head.getAttribute("aria-sort")).toBe("descending")
    expect(region().getByRole("columnheader", { name: "수량" }).getAttribute("aria-sort")).toBeNull()
  })

  it("열 머리를 누르면 그 열 오름차순, 다시 누르면 내림차순으로 바뀐다", async () => {
    const { region } = await openPositions()

    await click(region().getByRole("button", { name: "수량" }))

    expect(region().getByRole("columnheader", { name: "수량" }).getAttribute("aria-sort")).toBe("ascending")
    expect(rowTickers(region())).toEqual(["AAPL", "000660", "005930"])
    await click(region().getByRole("button", { name: "수량" }))
    expect(region().getByRole("columnheader", { name: "수량" }).getAttribute("aria-sort")).toBe("descending")
    expect(rowTickers(region())).toEqual(["005930", "000660", "AAPL"])
    expect(region().getByRole("columnheader", { name: "평가금액" }).getAttribute("aria-sort")).toBeNull()
  })
})

describe("검색 필터·시장 선택(L16, v2 §3-7)", () => {
  it("종목명 일부로 좁히고, 맞는 것이 없으면 «조건에 맞는 포지션이 없습니다» 를 보인다", async () => {
    const { region } = await openPositions()
    await eventually(() => region().getByText("삼성전자"))

    await changeText(region().getByLabelText("포지션 검색"), "삼성")

    expect(region().queryByRole("row", { name: /000660/ })).toBeNull()
    expect(region().getByRole("row", { name: /005930/ })).toBeTruthy()
    await changeText(region().getByLabelText("포지션 검색"), "없는이름")
    expect(region().getByText("조건에 맞는 포지션이 없습니다")).toBeTruthy()
    expect(region().queryByRole("table")).toBeNull()
  })

  it("코드로도 좁히고, 시장을 고르면 그 시장 포지션만 남는다", async () => {
    const { region } = await openPositions()

    await changeText(region().getByLabelText("포지션 검색"), "aap")
    expect(rowTickers(region())).toHaveLength(1)
    await changeText(region().getByLabelText("포지션 검색"), "")
    await chooseOption(region().getByLabelText("시장") as HTMLSelectElement, "NASDAQ")

    expect(rowTickers(region())).toEqual(["AAPL"])
  })
})

// devkit:test-change step-4 재리뷰 — 부하 속 전체 스위트에서 이 시험이 기본 5초를 넘겨(단독 통과) 이 describe 의 제한 시간만 15초로, 단언은 그대로
describe("새로고침(L16, v2 §3-10)", { timeout: 15_000 }, () => {
  it("누르면 포지션을 다시 요청하고 진행 중에는 비활성 + «새로고침 중…» 을 보인다", async () => {
    const slow = deferredResponse()
    let calls = 0
    const { region, fetchMock } = await openPositions(
      routes(undefined, {
        "/api/v1/accounts/1/positions": () => {
          calls += 1
          return calls === 1 ? jsonResponse(listBody(SAMSUNG)) : slow.promise
        },
      })
    )
    const before = positionGets(fetchMock)

    await click(region().getByRole("button", { name: "새로고침" }))

    await eventually(() => region().getByRole("button", { name: "새로고침 중…" }))
    expect((region().getByRole("button", { name: "새로고침 중…" }) as HTMLButtonElement).disabled).toBe(true)
    expect(positionGets(fetchMock)).toBe(before + 1)
    slow.resolve(jsonResponse(listBody(SAMSUNG, HYNIX)))
    await eventually(() => region().getByRole("button", { name: "새로고침" }))
    expect(region().getByRole("row", { name: /000660/ })).toBeTruthy()
  })
})

describe("포지션 상세(L17, v2 §3-9 중 v3 §11 이 뺀 항목 제외)", () => {
  it("행을 고르기 전에는 없고, 고르면 선택 종목의 평가금액·미실현 손익을 서버 값 그대로 보인다", async () => {
    const { main, region } = await openPositions()
    expect(main.queryByRole("region", { name: "포지션 상세" })).toBeNull()

    await click(await rowButton(region, "삼성전자 005930"))

    const detail = within(main.getByRole("region", { name: "포지션 상세" }))
    expect(within(detail.getByRole("group", { name: "평가금액" })).getByText("710,000")).toBeTruthy()
    expect(within(detail.getByRole("group", { name: "미실현 손익" })).getByText("+9,995")).toBeTruthy()
    expect(detail.getByText("005930")).toBeTruthy()
    expect(region().getByRole("button", { name: "삼성전자 005930" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("v3 §11 이 뺀 매입금액·종목 실현 손익·52주 위치·전략 자동 체결 비중은 만들지 않는다", async () => {
    const { main, region } = await openPositions()
    await click(await rowButton(region, "삼성전자 005930"))

    const detail = main.getByRole("region", { name: "포지션 상세" })
    for (const text of [/매입금액/, /종목 실현 손익/, /52주/, /전략 자동 체결/]) {
      expect(within(detail).queryByText(text), String(text)).toBeNull()
    }
  })

  it("다른 행을 고르면 상세가 그 종목으로 바뀐다", async () => {
    const { main, region } = await openPositions()
    await click(await rowButton(region, "삼성전자 005930"))

    await click(await rowButton(region, "SK하이닉스 000660"))

    const detail = within(main.getByRole("region", { name: "포지션 상세" }))
    expect(within(detail.getByRole("group", { name: "평가금액" })).getByText("2,000,000")).toBeTruthy()
  })
})

describe("행 끝 «주문» 이동(L17, v2 §3-8)", () => {
  it("열 머리는 11개(마지막 «작업»)이고 행마다 «주문» 버튼이 있다", async () => {
    const { region } = await openPositions()

    const heads = region().getAllByRole("columnheader").map((head) => head.textContent)
    expect(heads).toHaveLength(11)
    expect(heads.at(-1)).toBe("작업")
    expect(region().getAllByRole("button", { name: /주문$/ })).toHaveLength(3)
  })

  it("«주문» 을 누르면 주문 화면으로 가서 그 종목·시장이 이미 정해져 있다(시세 요청 포함)", async () => {
    const { view, region, fetchMock } = await openPositions()

    await click(region().getByRole("button", { name: "005930 주문" }))

    await eventually(() => within(view.getByRole("main")).getByRole("heading", { level: 1, name: "주문" }))
    const pageMain = within(view.getByRole("main"))
    await eventually(() => pageMain.getByRole("region", { name: "종목 헤더" }))
    const header = within(pageMain.getByRole("region", { name: "종목 헤더" }))
    expect(header.getByText("005930")).toBeTruthy()
    expect(header.getByText("KOSPI")).toBeTruthy()
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith("/api/market/features/005930"))).toBe(true)
  })

  it("해외 보유 종목도 서버 포지션의 시장(NASDAQ)으로 정해진다", async () => {
    const { view, region } = await openPositions()

    await click(region().getByRole("button", { name: "AAPL 주문" }))

    await eventually(() => within(view.getByRole("main")).getByRole("region", { name: "종목 헤더" }))
    const header = within(within(view.getByRole("main")).getByRole("region", { name: "종목 헤더" }))
    expect(header.getByText("AAPL")).toBeTruthy()
    expect(header.getByText("NASDAQ")).toBeTruthy()
  })
})

describe("접근성(axe-core, 색 대비 제외)", () => {
  it("정렬·검색·상세를 연 포지션 화면에 위반이 없다", async () => {
    const { region } = await openPositions()
    await click(await rowButton(region, "삼성전자 005930"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
