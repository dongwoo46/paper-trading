import { within } from "@testing-library/dom"
import axe from "axe-core"
import { act } from "react"
import { fireEvent } from "@testing-library/dom"
import { afterEach, describe, expect, it, vi } from "vitest"

// devkit:test-change step-6 리뷰 P03 사람 결정(2026-11-16) — 구독 결과 토스트는 별도 영역이 아니라 앱 전체 알림 스택 하나에 쌓음, 그래서 알림 영역 이름은 체결 알림 스택의 «체결 알림»
import { FakeEventSource } from "@/test/fake-event-source"
import {
  apiErrorBody,
  collectDailyBody,
  EXECUTION_EVENT_DATA,
  fredSeries,
  ingestHealthBody,
  kisCatalogBody,
  kisSubscriptionChangeBody,
  kisSubscriptionsBody,
  pykrxSymbol,
  routingStatusBody,
  selectionChangeBody,
  subscriptionStatusModes,
  symbolCatalogBody,
  upbitCatalogBody,
  upbitMarket,
  wsHealthModes,
  yfinanceSymbol,
} from "@/test/fixtures/backend-responses"
import { chooseOption, changeText, click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

type Responses = Record<string, RouteHandler | string>
type Scope = ReturnType<typeof within>

const STATUS = "/api/subscriptions/status"
const KIS_CATALOG = "/api/kis/symbols/catalog"
const KIS_LIST = "/api/kis/ws/subscriptions"

const KIS_ROWS: [string, string, string][] = [
  ["005930", "삼성전자", "KOSPI"],
  ["000660", "SK하이닉스", "KOSPI"],
  ["035720", "카카오", "KOSDAQ"],
]

const baseRoutes = (overrides: Responses = {}): Responses => ({
  [STATUS]: subscriptionStatusModes(3, 41, { mode: "paper", connectionStatus: "CONNECTED" }),
  "/api/kis/ws/health": wsHealthModes({ mode: "paper", status: "CONNECTED" }),
  "/api/subscriptions/routing-status": routingStatusBody("paper"),
  "/api/internal/kis/orderbook/ingest-health": ingestHealthBody(),
  [KIS_CATALOG]: kisCatalogBody(...KIS_ROWS),
  [KIS_LIST]: kisSubscriptionsBody({ paper: ["005930", "999999"] }),
  ...overrides,
})

/** 소스마다 카탈로그·구독 목록 경로와 응답, 구독 안 된 코드(subscribe)와 구독된 코드(subscribed) */
const SOURCES = {
  upbit: {
    label: "Upbit",
    catalog: ["/api/upbit/markets/catalog", upbitCatalogBody(upbitMarket("KRW-BTC", "비트코인", true), upbitMarket("KRW-ETH", "이더리움", false))],
    list: ["/api/upbit/markets/subscriptions", `[${upbitMarket("KRW-BTC", "비트코인", true)}]`],
    subscribe: "KRW-ETH",
    subscribed: "KRW-BTC",
  },
  pykrx: {
    label: "일봉 pykrx",
    catalog: ["/api/pykrx/symbols/catalog", symbolCatalogBody(pykrxSymbol("005930", "삼성전자", true), pykrxSymbol("000660", "SK하이닉스", false))],
    list: ["/api/pykrx/symbols/subscriptions", `[${pykrxSymbol("005930", "삼성전자", true)}]`],
    subscribe: "000660",
    subscribed: "005930",
  },
  yfinance: {
    label: "일봉 yfinance",
    catalog: ["/api/yfinance/symbols/catalog", symbolCatalogBody(yfinanceSymbol("AAPL", "Apple", true), yfinanceSymbol("MSFT", "Microsoft", false))],
    list: ["/api/yfinance/symbols/subscriptions", `[${yfinanceSymbol("AAPL", "Apple", true)}]`],
    subscribe: "MSFT",
    subscribed: "AAPL",
  },
  fred: {
    label: "거시 FRED",
    catalog: ["/api/fred/series/catalog", symbolCatalogBody(fredSeries("DGS10", "10-Year", true), fredSeries("DGS2", "2-Year", false))],
    list: ["/api/fred/series/subscriptions", `[${fredSeries("DGS10", "10-Year", true)}]`],
    subscribe: "DGS2",
    subscribed: "DGS10",
  },
} as const

const sourceRoutes = (key: keyof typeof SOURCES): Responses => ({
  [SOURCES[key].catalog[0]]: SOURCES[key].catalog[1],
  [SOURCES[key].list[0]]: SOURCES[key].list[1],
})

async function openManager(responses: Responses = baseRoutes()) {
  const app = await renderApp({ path: "/collector", responses })
  const main = within(app.view.getByRole("main"))
  await click(main.getByRole("tab", { name: "구독 관리" }))
  return { ...app, main }
}

const region = (scope: Scope, name: string) => within(scope.getByRole("region", { name }))

async function findRegion(scope: Scope, name: string) {
  await eventually(() => scope.getByRole("region", { name }))
  return region(scope, name)
}

async function selectSource(main: Scope, value: string) {
  await chooseOption(main.getByLabelText("소스") as HTMLSelectElement, value)
}

type Call = { url: string; method: string; body: unknown }

/** 변경(POST·DELETE) 요청만 모음 */
const changesOf = (fetchMock: ReturnType<typeof vi.fn>): Call[] =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === "POST" || init?.method === "DELETE")
    .map(([url, init]) => ({
      url: String(url),
      method: String(init.method),
      body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
    }))

const getsOf = (fetchMock: ReturnType<typeof vi.fn>, route: string) =>
  fetchMock.mock.calls.filter(([url, init]) => String(url).split("?")[0] === route && (init?.method ?? "GET") === "GET").length

const rowOf = (scope: Scope, code: string) => {
  const cell = scope.getByRole("cell", { name: code })
  return within(cell.closest("tr") as HTMLElement)
}

/** 드롭다운은 포인터 순서(down → up → click)로 열림 */
async function openMenu(trigger: HTMLElement) {
  await act(async () => {
    fireEvent.pointerDown(trigger)
    fireEvent.mouseDown(trigger)
    fireEvent.pointerUp(trigger)
    fireEvent.mouseUp(trigger)
    fireEvent.click(trigger)
  })
}

describe("틀(v3 §8-2): 소스 선택 · 요약 · 카탈로그 · 구독 중 목록", () => {
  it("소스 선택 다섯 가지가 있고 KIS 실시간이 먼저다", async () => {
    const { main } = await openManager()

    const select = main.getByLabelText("소스") as HTMLSelectElement

    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      "KIS 실시간",
      "Upbit",
      "일봉 pykrx",
      "일봉 yfinance",
      "거시 FRED",
    ])
    expect(select.value).toBe("kis")
  })

  it("KIS: 구독 수·카탈로그 수·연결 요약(모드·상태·슬롯)과 두 영역 열 머리", async () => {
    const { main } = await openManager()
    const catalog = await findRegion(main, "카탈로그")
    const subscribed = await findRegion(main, "구독 중 목록")
    await eventually(() => catalog.getByRole("table"))
    await eventually(() => subscribed.getByRole("table"))

    expect(main.getByText("구독 2개")).toBeTruthy()
    expect(main.getByText("카탈로그 2500개")).toBeTruthy()
    const summary = within(main.getByRole("group", { name: "연결 요약" }))
    expect(summary.getByText("paper")).toBeTruthy()
    expect(summary.getByText("연결됨")).toBeTruthy()
    expect(summary.getByText("슬롯 3/41")).toBeTruthy()
    expect(catalog.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["코드", "이름", "시장", "구독 상태", "작업"])
    expect(subscribed.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["코드", "이름", "시장", "작업"])
  })

  it("KIS: 카탈로그는 모드·채널 ws 로 요청하고 구독 중 목록은 ws/subscriptions 하나만 쓴다(symbols/subscriptions 는 호출 0)", async () => {
    const { main, fetchMock } = await openManager()
    await findRegion(main, "카탈로그")
    await eventually(() => within(main.getByRole("region", { name: "구독 중 목록" })).getByRole("table"))

    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls).toContain(`${KIS_CATALOG}?query=&mode=paper&channel=ws&limit=500`)
    expect(urls.filter((url) => url.startsWith("/api/kis/symbols/subscriptions"))).toEqual([])
  })

  it("KIS: 구독 상태는 구독 중 목록으로 정하고 이름은 카탈로그에서 찾으며 없으면 «-»", async () => {
    const { main } = await openManager()
    const catalog = await findRegion(main, "카탈로그")
    const subscribed = await findRegion(main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("table"))
    await eventually(() => catalog.getByRole("table"))

    expect(within(rowOf(catalog, "005930").getAllByRole("cell")[3]).getByText("구독 중")).toBeTruthy()
    expect(rowOf(catalog, "000660").getByText("미구독")).toBeTruthy()
    expect(rowOf(subscribed, "005930").getByText("삼성전자")).toBeTruthy()
    expect(within(rowOf(subscribed, "999999").getAllByRole("cell")[1]).getByText("-")).toBeTruthy()
  })

  it.each(Object.keys(SOURCES) as (keyof typeof SOURCES)[])("%s: 같은 틀로 그 소스의 카탈로그와 구독 중 목록을 보인다", async (key) => {
    const { main } = await openManager(baseRoutes(sourceRoutes(key)))
    await selectSource(main, key)

    const catalog = await findRegion(main, "카탈로그")
    const subscribed = await findRegion(main, "구독 중 목록")

    await eventually(() => catalog.getByRole("cell", { name: SOURCES[key].subscribe }))
    await eventually(() => subscribed.getByRole("cell", { name: SOURCES[key].subscribed }))
    expect(subscribed.queryByRole("cell", { name: SOURCES[key].subscribe })).toBeNull()
    expect(main.getByText("구독 1개")).toBeTruthy()
    expect(catalog.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["코드", "이름", "시장", "구독 상태", "작업"])
  })

  it("두 표는 좁은 폭에서 가로 스크롤 틀 + 첫 열 고정이고 열 개수는 그대로다(EDGE-09)", async () => {
    const { main } = await openManager()
    const catalog = await findRegion(main, "카탈로그")
    const subscribed = await findRegion(main, "구독 중 목록")
    await eventually(() => catalog.getByRole("table"))
    await eventually(() => subscribed.getByRole("table"))

    for (const [scope, columns] of [[catalog, 5], [subscribed, 4]] as const) {
      const table = scope.getByRole("table")
      expect(table.parentElement?.className).toContain("overflow-x-auto")
      expect(within(table).getAllByRole("row")[1].querySelector("td")?.className).toContain("sticky")
      expect(scope.getAllByRole("columnheader")).toHaveLength(columns)
    }
  })

  it("KIS 가 아닌 소스에는 연결 요약이 없다(서버가 소스별 연결 상태를 주지 않음)", async () => {
    const { main } = await openManager(baseRoutes(sourceRoutes("upbit")))
    await selectSource(main, "upbit")
    await findRegion(main, "카탈로그")

    expect(main.queryByRole("group", { name: "연결 요약" })).toBeNull()
  })
})

describe("KIS 모드(paper 우선, 서버는 모드를 이름순 live·paper 로 줌)", () => {
  const twoModes = () =>
    subscriptionStatusModes(
      3,
      41,
      { mode: "live", connectionStatus: "CONNECTED" },
      { mode: "paper", connectionStatus: "CONNECTED" }
    )

  it("live 가 앞에 와도 paper 로 시작하고 카탈로그·구독 목록 요청에 live 가 한 번도 나가지 않는다", async () => {
    const { main, fetchMock } = await openManager(baseRoutes({ [STATUS]: twoModes() }))
    await findRegion(main, "카탈로그")
    await eventually(() => within(main.getByRole("region", { name: "구독 중 목록" })).getByRole("table"))

    expect((main.getByLabelText("모드") as HTMLSelectElement).value).toBe("paper")
    // 수집 현황 탭이 모드마다 보는 라우팅 상태 요청은 구독 관리의 요청이 아니라 뺌
    const urls = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith("/api/kis/"))
    expect(urls.filter((url) => url.includes("mode=live"))).toEqual([])
    expect(urls).toContain(`${KIS_CATALOG}?query=&mode=paper&channel=ws&limit=500`)
  })

  it("구독 상태가 늦게 와도 틀을 다시 만들지 않아 입력해 둔 검색어가 남고 요청도 paper 하나다", async () => {
    const statusGate = deferredResponse()
    const { main, fetchMock } = await openManager(baseRoutes({ [STATUS]: () => statusGate.promise }))
    const catalog = await findRegion(main, "카탈로그")
    await changeText(catalog.getByLabelText("카탈로그 검색"), "삼성")

    statusGate.resolve(jsonResponse(twoModes()))

    await eventually(() => main.getByLabelText("모드"))
    expect((catalog.getByLabelText("카탈로그 검색") as HTMLInputElement).value).toBe("삼성")
    const catalogUrls = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith(KIS_CATALOG))
    expect(new Set(catalogUrls).size).toBe(1)
  })

  it("모드 칸에서 live 를 고르면 카탈로그·구독 요청이 live 로 나간다(고르기 전에는 paper)", async () => {
    const { main, fetchMock } = await openManager(
      baseRoutes({
        [STATUS]: twoModes(),
        [KIS_LIST]: (_url, init) =>
          init?.method === "POST"
            ? jsonResponse(kisSubscriptionChangeBody("added", "live", "000660"))
            : jsonResponse(kisSubscriptionsBody({ live: ["035720"], paper: ["005930"] })),
      })
    )
    await findRegion(main, "카탈로그")
    await eventually(() => main.getByLabelText("모드"))

    await chooseOption(main.getByLabelText("모드") as HTMLSelectElement, "live")

    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))
    await click(catalog.getByRole("button", { name: "000660 구독" }))
    await eventually(() => expect(changesOf(fetchMock)).toHaveLength(1))
    expect(changesOf(fetchMock)[0].body).toEqual({ mode: "live", symbol: "000660" })
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("mode=live&channel=ws"))).toBe(true)
  })
})

describe("4상태·디코더 검사(RISK-10)", () => {
  it("카탈로그 항목의 모양이 이상하면 카탈로그 영역만 에러, 구독 중 목록은 정상", async () => {
    const { main } = await openManager(
      baseRoutes({ [KIS_CATALOG]: kisCatalogBody(...KIS_ROWS).replace('"symbol":"005930",', "") })
    )

    const catalog = await findRegion(main, "카탈로그")
    const subscribed = await findRegion(main, "구독 중 목록")

    await eventually(() => catalog.getByRole("alert"))
    await eventually(() => subscribed.getByRole("table"))
    expect(subscribed.queryByRole("alert")).toBeNull()
  })

  it("구독 목록 실패는 구독 중 목록 영역 에러 + «다시 시도»(그 요청만 다시)", async () => {
    let failing = true
    const { main, fetchMock } = await openManager(
      baseRoutes({ [KIS_LIST]: () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(kisSubscriptionsBody({ paper: ["005930"] }))) })
    )
    const subscribed = await findRegion(main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("alert"))
    const catalogBefore = getsOf(fetchMock, KIS_CATALOG)

    failing = false
    await click(subscribed.getByRole("button", { name: "다시 시도" }))

    await eventually(() => subscribed.getByRole("cell", { name: "005930" }))
    expect(getsOf(fetchMock, KIS_CATALOG)).toBe(catalogBefore)
  })

  it("로딩(응답 보류) 중에는 자리 표시를 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openManager(baseRoutes({ [KIS_CATALOG]: () => pending.promise }))

    const catalog = await findRegion(main, "카탈로그")

    expect(catalog.getByRole("status")).toBeTruthy()
  })

  it("구독 중 목록 로딩(응답 보류) 중에는 자리 표시를 보이고 카탈로그는 그대로 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openManager(baseRoutes({ [KIS_LIST]: () => pending.promise }))

    const subscribed = await findRegion(main, "구독 중 목록")

    expect(subscribed.getByRole("status")).toBeTruthy()
  })

  describe("KIS 연결 요약 줄", () => {
    it("로딩(구독 상태 응답 보류) 중에는 자리 표시", async () => {
      const pending = deferredResponse()
      const { main } = await openManager(baseRoutes({ [STATUS]: () => pending.promise }))

      await findRegion(main, "카탈로그")

      expect(within(main.getByRole("group", { name: "연결 요약" })).getByRole("status")).toBeTruthy()
    })

    it("이 모드의 보고가 없으면 «이 모드의 연결 보고가 없습니다»", async () => {
      const { main } = await openManager(baseRoutes({ [STATUS]: subscriptionStatusModes(0, 41) }))

      await findRegion(main, "카탈로그")

      await eventually(() => within(main.getByRole("group", { name: "연결 요약" })).getByText("이 모드의 연결 보고가 없습니다"))
    })

    it("실패하면 그 줄만 에러 + «다시 시도»(카탈로그·구독 중 목록은 정상)", async () => {
      let failing = true
      const { main } = await openManager(
        baseRoutes({
          [STATUS]: () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(subscriptionStatusModes(3, 41, { mode: "paper", connectionStatus: "CONNECTED" }))),
        })
      )
      const catalog = await findRegion(main, "카탈로그")
      await eventually(() => catalog.getByRole("table"))
      const summary = within(main.getByRole("group", { name: "연결 요약" }))
      await eventually(() => summary.getByRole("alert"))

      failing = false
      await click(summary.getByRole("button", { name: "다시 시도" }))

      await eventually(() => summary.getByText("슬롯 3/41"))
    })
  })

  it("빈 상태: 카탈로그가 비면 «카탈로그가 비어 있습니다», 구독이 없으면 «구독 중인 항목이 없습니다»", async () => {
    const { main } = await openManager(
      baseRoutes({ [KIS_CATALOG]: kisCatalogBody(), [KIS_LIST]: kisSubscriptionsBody({ paper: [] }) })
    )

    await eventually(() => region(main, "카탈로그").getByText("카탈로그가 비어 있습니다"))
    await eventually(() => region(main, "구독 중 목록").getByText("구독 중인 항목이 없습니다"))
  })
})

describe("20건씩 더보기 · 검색 · 필터", () => {
  const manyRows: [string, string, string][] = Array.from({ length: 45 }, (_, index) => [
    `C${String(index).padStart(2, "0")}`,
    `종목 ${index}`,
    index % 2 === 0 ? "KOSPI" : "KOSDAQ",
  ])
  const manyRoutes = () => baseRoutes({ [KIS_CATALOG]: kisCatalogBody(...manyRows), [KIS_LIST]: kisSubscriptionsBody({ paper: ["C00"] }) })

  it("처음 20건, «더보기» 마다 20건씩 늘고 다 보이면 단추가 사라진다", async () => {
    const { main } = await openManager(manyRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))

    const bodyRows = () => catalog.getAllByRole("row").length - 1
    expect(bodyRows()).toBe(20)
    expect(catalog.getByText("20건 표시 / 전체 45건")).toBeTruthy()

    await click(catalog.getByRole("button", { name: "더보기" }))
    expect(bodyRows()).toBe(40)
    await click(catalog.getByRole("button", { name: "더보기" }))
    expect(bodyRows()).toBe(45)
    expect(catalog.queryByRole("button", { name: "더보기" })).toBeNull()
  })

  it("검색은 «검색» 을 눌러야 query 로 서버에 나가고 보이는 개수는 처음 20건으로 돌아간다", async () => {
    const { main, fetchMock } = await openManager(manyRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))
    await click(catalog.getByRole("button", { name: "더보기" }))

    await changeText(catalog.getByLabelText("카탈로그 검색"), "삼성")
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("query=%EC%82%BC%EC%84%B1"))).toBe(false)
    await click(catalog.getByRole("button", { name: "검색" }))

    await eventually(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes(`query=${encodeURIComponent("삼성")}`))).toBe(true))
    await eventually(() => expect(catalog.getAllByRole("row").length - 1).toBe(20))
  })

  it("구독 상태 필터는 요청 없이 받은 목록에서 거른다", async () => {
    const { main, fetchMock } = await openManager(manyRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))
    const before = getsOf(fetchMock, KIS_CATALOG)

    await chooseOption(catalog.getByLabelText("구독 상태") as HTMLSelectElement, "subscribed")

    expect(catalog.getAllByRole("row")).toHaveLength(2)
    expect(catalog.getByRole("cell", { name: "C00" })).toBeTruthy()
    expect(getsOf(fetchMock, KIS_CATALOG)).toBe(before)
  })
})

describe("카탈로그 시장 필터(서버 파라미터)·500건 잘림 안내", () => {
  const rows: [string, string, string][] = Array.from({ length: 45 }, (_, index) => [
    `C${String(index).padStart(2, "0")}`,
    `종목 ${index}`,
    index % 2 === 0 ? "KOSPI" : "KOSDAQ",
  ])
  /** 서버처럼 시장·검색어로 거른 카탈로그 */
  const serverFiltered: RouteHandler = (url) => {
    const params = new URL(url, "http://localhost").searchParams
    const market = params.get("market") ?? ""
    const query = params.get("query") ?? ""
    const found = rows.filter(([, name, rowMarket]) => (market === "" || rowMarket === market) && name.includes(query))
    return jsonResponse(kisCatalogBody(...found))
  }
  const routes = () => baseRoutes({ [KIS_CATALOG]: serverFiltered, [KIS_LIST]: kisSubscriptionsBody({ paper: [] }) })
  const catalogUrls = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith(KIS_CATALOG))

  it("시장을 고르면 market 파라미터가 서버로 나가고 서버가 거른 22건이 보인다(받은 500건 안에서 거르지 않음)", async () => {
    const { main, fetchMock } = await openManager(routes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))

    await chooseOption(catalog.getByLabelText("시장") as HTMLSelectElement, "KOSDAQ")

    await eventually(() => catalog.getByText("20건 표시 / 전체 22건"))
    expect(catalogUrls(fetchMock).some((url) => url.includes("market=KOSDAQ"))).toBe(true)
    expect(catalog.getAllByRole("row").slice(1).every((row) => within(row).queryByText("KOSDAQ") !== null)).toBe(true)
  })

  it("시장을 고른 뒤에도 선택지에 다른 시장이 남아 바로 바꿀 수 있다(선택지는 시장 필터 없는 결과에서)", async () => {
    const { main } = await openManager(routes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))
    await chooseOption(catalog.getByLabelText("시장") as HTMLSelectElement, "KOSDAQ")
    await eventually(() => catalog.getByText("20건 표시 / 전체 22건"))

    const options = Array.from((catalog.getByLabelText("시장") as HTMLSelectElement).options).map((option) => option.value)

    expect(options).toEqual(["", "KOSDAQ", "KOSPI"])
  })

  it("고른 시장이 새 검색 결과에 없어도 선택 칸은 그 시장 그대로이고(전체로 거짓 표시 안 함) «전체» 로 풀 수 있다", async () => {
    const { main } = await openManager(routes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))
    await chooseOption(catalog.getByLabelText("시장") as HTMLSelectElement, "KOSDAQ")
    await eventually(() => catalog.getByText("20건 표시 / 전체 22건"))

    // 짝수 번호는 모두 KOSPI 라 «종목 0» 은 KOSDAQ 이 아님
    await changeText(catalog.getByLabelText("카탈로그 검색"), "종목 0")
    await click(catalog.getByRole("button", { name: "검색" }))

    await eventually(() => catalog.getByText("카탈로그가 비어 있습니다"))
    expect((catalog.getByLabelText("시장") as HTMLSelectElement).value).toBe("KOSDAQ")
    await chooseOption(catalog.getByLabelText("시장") as HTMLSelectElement, "")
    await eventually(() => catalog.getByRole("cell", { name: "C00" }))
  })

  it("시장을 고르면 보이는 개수는 처음 20건으로 돌아간다", async () => {
    const { main } = await openManager(routes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("table"))
    await click(catalog.getByRole("button", { name: "더보기" }))
    expect(catalog.getAllByRole("row").length - 1).toBe(40)

    await chooseOption(catalog.getByLabelText("시장") as HTMLSelectElement, "KOSPI")

    await eventually(() => catalog.getByText("20건 표시 / 전체 23건"))
  })

  const capped = (count: number): RouteHandler => () =>
    jsonResponse(kisCatalogBody(...Array.from({ length: count }, (_, i): [string, string, string] => [`K${i}`, `이름${i}`, "KOSPI"])))

  it("서버 상한(500건)만큼 받았으면 «검색으로 좁혀 주세요» 안내를 보인다", async () => {
    const { main } = await openManager(baseRoutes({ [KIS_CATALOG]: capped(500) }))
    const catalog = await findRegion(main, "카탈로그")

    await eventually(() => catalog.getByText("카탈로그가 500건을 넘어 일부만 보입니다. 검색으로 좁혀 주세요."))
  })

  it("500건 미만이면 안내가 없다", async () => {
    const { main } = await openManager(baseRoutes({ [KIS_CATALOG]: capped(499) }))
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByText(/전체 499건/))

    expect(catalog.queryByText(/검색으로 좁혀 주세요/)).toBeNull()
  })
})

describe("구독(RULE-07 연타 방지·결과 토스트)", () => {
  const subscribeRoutes = (changeHandler: RouteHandler = () => jsonResponse(kisSubscriptionChangeBody("added", "paper", "000660"))) =>
    baseRoutes({ [KIS_LIST]: (url, init) => (init?.method === "POST" ? changeHandler(url, init) : jsonResponse(kisSubscriptionsBody({ paper: ["005930"] }))) })

  it("«구독» 한 번에 ws/subscriptions 로 POST 한 건({mode, symbol}), 성공 토스트 «구독했습니다»", async () => {
    const { main, body, fetchMock } = await openManager(subscribeRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))

    await click(catalog.getByRole("button", { name: "000660 구독" }))

    await eventually(() => within(body.getByRole("region", { name: "체결 알림" })).getByText("구독했습니다"))
    expect(changesOf(fetchMock)).toEqual([{ url: KIS_LIST, method: "POST", body: { mode: "paper", symbol: "000660" } }])
  })

  it("연타해도 POST 는 한 건, 요청 중에는 그 종목 버튼이 비활성이다", async () => {
    const pending = deferredResponse()
    const { main, fetchMock } = await openManager(subscribeRoutes(() => pending.promise))
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))
    const button = catalog.getByRole("button", { name: "000660 구독" })

    await act(async () => {
      fireEvent.click(button)
      fireEvent.click(button)
    })
    await click(button)

    expect(changesOf(fetchMock)).toHaveLength(1)
    expect((catalog.getByRole("button", { name: "000660 구독" }) as HTMLButtonElement).disabled).toBe(true)
    expect((catalog.getByRole("button", { name: "035720 구독" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it("성공하면 그 소스의 구독 목록·카탈로그와 구독 상태를 다시 받는다", async () => {
    const { main, fetchMock } = await openManager(subscribeRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))
    const before = { list: getsOf(fetchMock, KIS_LIST), catalog: getsOf(fetchMock, KIS_CATALOG), status: getsOf(fetchMock, STATUS) }

    await click(catalog.getByRole("button", { name: "000660 구독" }))

    await eventually(() => {
      expect(getsOf(fetchMock, KIS_LIST)).toBeGreaterThan(before.list)
      expect(getsOf(fetchMock, KIS_CATALOG)).toBeGreaterThan(before.catalog)
      expect(getsOf(fetchMock, STATUS)).toBeGreaterThan(before.status)
    })
  })

  it("서버가 거절 상태(limit_exceeded)를 200 으로 주면 «요청 실패: 사유» 토스트이고 목록은 다시 받지 않는다", async () => {
    const { main, body, fetchMock } = await openManager(
      subscribeRoutes(() => jsonResponse(kisSubscriptionChangeBody("limit_exceeded", "paper", "000660")))
    )
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))
    const listBefore = getsOf(fetchMock, KIS_LIST)

    await click(catalog.getByRole("button", { name: "000660 구독" }))

    await eventually(() => within(body.getByRole("region", { name: "체결 알림" })).getByText("요청 실패: 구독 한도를 넘었습니다"))
    expect(getsOf(fetchMock, KIS_LIST)).toBe(listBefore)
  })

  it("서버 오류(5xx)는 «요청 실패: 사유» 토스트(서버 원문은 싣지 않음), 버튼은 다시 활성", async () => {
    const { main, body } = await openManager(
      subscribeRoutes(() => jsonResponse(apiErrorBody(500, "BOOM", "내부 원문 abc"), 500))
    )
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))

    await click(catalog.getByRole("button", { name: "000660 구독" }))

    const toasts = within(body.getByRole("region", { name: "체결 알림" }))
    await eventually(() => toasts.getByText("요청 실패: 서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요."))
    expect(toasts.queryByText(/내부 원문/)).toBeNull()
    expect((catalog.getByRole("button", { name: "000660 구독" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it.each(Object.keys(SOURCES) as (keyof typeof SOURCES)[])("%s: 소스마다 다른 요청 키로 POST 한 건", async (key) => {
    const requestKey = { upbit: "market", pykrx: "symbol", yfinance: "ticker", fred: "seriesId" }[key]
    const [listRoute, listBody] = SOURCES[key].list
    const { main, fetchMock } = await openManager(
      baseRoutes({
        ...sourceRoutes(key),
        [listRoute]: (_url, init) =>
          init?.method === "POST" ? jsonResponse(selectionChangeBody("added", requestKey, SOURCES[key].subscribe)) : jsonResponse(listBody),
      })
    )
    await selectSource(main, key)
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: `${SOURCES[key].subscribe} 구독` }))

    await click(catalog.getByRole("button", { name: `${SOURCES[key].subscribe} 구독` }))

    await eventually(() => expect(changesOf(fetchMock)).toHaveLength(1))
    expect(changesOf(fetchMock)[0]).toEqual({
      url: listRoute,
      method: "POST",
      body: { [requestKey]: SOURCES[key].subscribe },
    })
  })
})

describe("알림은 앱 전체의 한 스택(체결 알림과 겹치지 않음)", () => {
  const subscribeRoutes = () =>
    baseRoutes({
      [KIS_LIST]: (_url, init) =>
        init?.method === "POST"
          ? jsonResponse(kisSubscriptionChangeBody("added", "paper", "000660"))
          : jsonResponse(kisSubscriptionsBody({ paper: ["005930"] })),
    })

  it("알림 영역은 화면에 하나뿐이고 구독 결과도 그 안에 쌓인다", async () => {
    const { main, body } = await openManager(subscribeRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))

    await click(catalog.getByRole("button", { name: "000660 구독" }))

    await eventually(() => within(body.getByRole("region", { name: "체결 알림" })).getByText("구독했습니다"))
    expect(body.getAllByRole("region", { name: /알림$/ })).toHaveLength(1)
  })

  it("구독 결과와 체결 알림이 같은 스택에 함께 보인다(서로 가리지 않음)", async () => {
    const { main, body } = await openManager(subscribeRoutes())
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("button", { name: "000660 구독" }))
    await click(catalog.getByRole("button", { name: "000660 구독" }))
    await eventually(() => body.getByText("구독했습니다"))

    await act(async () => {
      FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA)
    })

    const stack = within(body.getByRole("region", { name: "체결 알림" }))
    expect(stack.getByText("구독했습니다")).toBeTruthy()
    expect(stack.getByText("매수 체결")).toBeTruthy()
  })
})

describe("해지(RULE-07 확인 단계)", () => {
  const unsubscribeRoutes = () =>
    baseRoutes({
      [KIS_LIST]: (_url, init) =>
        init?.method === "DELETE"
          ? jsonResponse(kisSubscriptionChangeBody("removed", "paper", "005930"))
          : jsonResponse(kisSubscriptionsBody({ paper: ["005930", "999999"] })),
    })

  async function openUnsubscribeDialog() {
    const app = await openManager(unsubscribeRoutes())
    const subscribed = await findRegion(app.main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("button", { name: "005930 해지" }))
    await click(subscribed.getByRole("button", { name: "005930 해지" }))
    return { ...app, subscribed }
  }

  it("«해지» 를 눌러도 확인 단계가 먼저 뜨고 DELETE 는 0건이다", async () => {
    const { body, fetchMock } = await openUnsubscribeDialog()

    await eventually(() => body.getByRole("alertdialog"))

    expect(within(body.getByRole("alertdialog")).getByText("005930 구독을 해지합니다.")).toBeTruthy()
    expect(changesOf(fetchMock)).toEqual([])
  })

  it("«닫기» 는 DELETE 0건으로 닫힌다", async () => {
    const { body, fetchMock } = await openUnsubscribeDialog()
    await eventually(() => body.getByRole("alertdialog"))

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "닫기" }))

    await eventually(() => expect(body.queryByRole("alertdialog")).toBeNull())
    expect(changesOf(fetchMock)).toEqual([])
  })

  it("확인(«해지») 하면 DELETE 한 건({mode, symbol}), 성공 토스트 «해지했습니다» 와 목록·상태 다시 받기", async () => {
    const { body, fetchMock } = await openUnsubscribeDialog()
    await eventually(() => body.getByRole("alertdialog"))
    const before = { list: getsOf(fetchMock, KIS_LIST), status: getsOf(fetchMock, STATUS) }

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "해지" }))

    await eventually(() => within(body.getByRole("region", { name: "체결 알림" })).getByText("해지했습니다"))
    expect(changesOf(fetchMock)).toEqual([{ url: KIS_LIST, method: "DELETE", body: { mode: "paper", symbol: "005930" } }])
    await eventually(() => {
      expect(getsOf(fetchMock, KIS_LIST)).toBeGreaterThan(before.list)
      expect(getsOf(fetchMock, STATUS)).toBeGreaterThan(before.status)
    })
  })

  it("확인하면 확인 대화상자가 닫힌다(요청 결과는 토스트로)", async () => {
    const { body } = await openUnsubscribeDialog()
    await eventually(() => body.getByRole("alertdialog"))

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "해지" }))

    await eventually(() => expect(body.queryByRole("alertdialog")).toBeNull())
  })

  it("확인 단계에서 연타해도 DELETE 는 한 건", async () => {
    const pending = deferredResponse()
    const app = await openManager(
      baseRoutes({ [KIS_LIST]: (_url, init) => (init?.method === "DELETE" ? pending.promise : jsonResponse(kisSubscriptionsBody({ paper: ["005930"] }))) })
    )
    const subscribed = await findRegion(app.main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("button", { name: "005930 해지" }))
    await click(subscribed.getByRole("button", { name: "005930 해지" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    const confirm = within(app.body.getByRole("alertdialog")).getByRole("button", { name: "해지" })

    await act(async () => {
      fireEvent.click(confirm)
      fireEvent.click(confirm)
    })

    expect(changesOf(app.fetchMock)).toHaveLength(1)
  })
})

describe("작업 메뉴(카탈로그 동기화·일봉 일괄 수집)", () => {
  const menuItems = async (key: keyof typeof SOURCES) => {
    const app = await openManager(baseRoutes(sourceRoutes(key)))
    await selectSource(app.main, key)
    await findRegion(app.main, "카탈로그")
    await openMenu(app.main.getByRole("button", { name: "작업" }))
    await eventually(() => app.body.getByRole("menu"))
    return app.body.queryAllByRole("menuitem").map((item) => item.textContent)
  }

  it("KIS 에는 작업 메뉴가 없다(항목이 하나도 없는 빈 메뉴를 두지 않음)", async () => {
    const { main } = await openManager()
    await findRegion(main, "카탈로그")

    expect(main.queryByRole("button", { name: "작업" })).toBeNull()
  })

  it.each([
    ["upbit", ["카탈로그 동기화"]],
    ["pykrx", ["카탈로그 동기화", "일봉 일괄 수집"]],
    ["yfinance", ["일봉 일괄 수집"]],
    ["fred", ["카탈로그 동기화"]],
  ] as const)("%s 의 작업 메뉴 항목: %j (yfinance 에 동기화 없음)", async (key, expected) => {
    expect(await menuItems(key)).toEqual(expected)
  })

  it("카탈로그 동기화: POST 한 건, 실행 중 메뉴 비활성, 끝나면 처리 건수 토스트와 카탈로그 다시 받기", async () => {
    const pending = deferredResponse()
    const route = "/api/upbit/markets/catalog/sync"
    const { main, body, fetchMock } = await openManager(
      baseRoutes({ ...sourceRoutes("upbit"), [route]: () => pending.promise })
    )
    await selectSource(main, "upbit")
    await findRegion(main, "카탈로그")
    await openMenu(main.getByRole("button", { name: "작업" }))
    await eventually(() => body.getByRole("menu"))
    const catalogBefore = getsOf(fetchMock, "/api/upbit/markets/catalog")

    await click(body.getByRole("menuitem", { name: "카탈로그 동기화" }))

    expect(changesOf(fetchMock)).toEqual([{ url: route, method: "POST", body: undefined }])
    expect(main.getByText("카탈로그 동기화 중…")).toBeTruthy()
    expect((main.getByRole("button", { name: "작업" }) as HTMLButtonElement).disabled).toBe(true)
    pending.resolve(jsonResponse('{"status":"synced","processed":120}'))
    const toasts = within(body.getByRole("region", { name: "체결 알림" }))
    await eventually(() => toasts.getByText("카탈로그를 동기화했습니다"))
    expect(toasts.getByText("처리 120건")).toBeTruthy()
    await eventually(() => expect(getsOf(fetchMock, "/api/upbit/markets/catalog")).toBeGreaterThan(catalogBefore))
  })

  it("동기화 실패는 «요청 실패: 사유» 토스트", async () => {
    const { main, body } = await openManager(
      baseRoutes({ ...sourceRoutes("upbit"), "/api/upbit/markets/catalog/sync": () => jsonResponse(apiErrorBody(502, "UP"), 502) })
    )
    await selectSource(main, "upbit")
    await findRegion(main, "카탈로그")
    await openMenu(main.getByRole("button", { name: "작업" }))
    await eventually(() => body.getByRole("menu"))

    await click(body.getByRole("menuitem", { name: "카탈로그 동기화" }))

    await eventually(() => within(body.getByRole("region", { name: "체결 알림" })).getByText(/^요청 실패: /))
  })
})

describe("일봉 일괄 수집(quant-worker /collect/daily)", () => {
  const COLLECT = "/api-quant/collect/daily"

  async function openCollectDialog(collect: RouteHandler) {
    const app = await openManager(baseRoutes({ ...sourceRoutes("pykrx"), [COLLECT]: collect }))
    await selectSource(app.main, "pykrx")
    const subscribed = await findRegion(app.main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("cell", { name: "005930" }))
    await openMenu(app.main.getByRole("button", { name: "작업" }))
    await eventually(() => app.body.getByRole("menu"))
    await click(app.body.getByRole("menuitem", { name: "일봉 일괄 수집" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    return app
  }

  it("확인 단계에 대상 수(구독 중 목록 개수)를 보이고 확인 전에는 요청 0건이다", async () => {
    const { body, fetchMock } = await openCollectDialog(() => jsonResponse(collectDailyBody()))

    expect(within(body.getByRole("alertdialog")).getByText("구독 중인 1종목의 일봉을 수집합니다. 시간이 오래 걸릴 수 있습니다.")).toBeTruthy()
    expect(changesOf(fetchMock)).toEqual([])
  })

  it("실행하면 provider 만 POST 하고 실행 중에는 작업이 비활성, 끝나면 성공·실패 건수를 보인다", async () => {
    const pending = deferredResponse()
    const { main, body, fetchMock } = await openCollectDialog(() => pending.promise)

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "수집 실행" }))

    expect(changesOf(fetchMock)).toEqual([{ url: COLLECT, method: "POST", body: { provider: "pykrx" } }])
    expect(main.getByText("일봉 수집 중…")).toBeTruthy()
    // 확인 대화상자가 닫히는 동안은 뒤 화면이 접근성 트리에서 숨겨져 닫힌 뒤에 찾음
    await eventually(() => expect((main.getByRole("button", { name: "작업" }) as HTMLButtonElement).disabled).toBe(true))
    pending.resolve(jsonResponse(collectDailyBody()))
    await eventually(() => main.getByText("일봉 수집 결과: 성공 8건 · 실패 2건"))
    expect((main.getByRole("button", { name: "작업" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it("«닫기» 는 요청 0건", async () => {
    const { body, fetchMock } = await openCollectDialog(() => jsonResponse(collectDailyBody()))

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "닫기" }))

    await eventually(() => expect(body.queryByRole("alertdialog")).toBeNull())
    expect(changesOf(fetchMock)).toEqual([])
  })

  it("연결이 끊기거나 제한 시간이 지나면 실패로 단정하지 않고 «결과 확인 필요»", async () => {
    const { main, body } = await openCollectDialog(() => {
      throw new TypeError("network")
    })

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "수집 실행" }))

    await eventually(() => main.getByText(/^결과 확인 필요: /))
    expect(main.queryByText(/요청 실패/)).toBeNull()
  })

  it.each([502, 504])("게이트웨이 %i 도 서버가 계속 수집 중일 수 있어 «결과 확인 필요»(실패 토스트 없음)", async (status) => {
    const { main, body } = await openCollectDialog(() => jsonResponse("<html>gateway</html>", status))

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "수집 실행" }))

    await eventually(() => main.getByText(/^결과 확인 필요: /))
    expect(body.queryByText(/^요청 실패: /)).toBeNull()
  })

  it("서버 오류(500)는 «요청 실패: 사유» 토스트", async () => {
    const { body } = await openCollectDialog(() => jsonResponse('{"detail":"boom"}', 500))

    await click(within(body.getByRole("alertdialog")).getByRole("button", { name: "수집 실행" }))

    await eventually(() => within(body.getByRole("region", { name: "체결 알림" })).getByText(/^요청 실패: /))
  })

  it("구독 중인 종목이 없으면 메뉴 항목이 비활성이다", async () => {
    const { main, body } = await (async () => {
      const app = await openManager(
        baseRoutes({ ...sourceRoutes("pykrx"), "/api/pykrx/symbols/subscriptions": "[]" })
      )
      await selectSource(app.main, "pykrx")
      await eventually(() => region(app.main, "구독 중 목록").getByText("구독 중인 항목이 없습니다"))
      await openMenu(app.main.getByRole("button", { name: "작업" }))
      await eventually(() => app.body.getByRole("menu"))
      return app
    })()

    expect(main).toBeTruthy()
    expect(body.getByRole("menuitem", { name: "일봉 일괄 수집" }).getAttribute("aria-disabled")).toBe("true")
  })
})

describe("탭을 오가도 작업 상태는 이어진다(안 보이는 탭 패널은 내려가므로 탭 위에 둠)", () => {
  const COLLECT = "/api-quant/collect/daily"

  async function startCollect(collect: RouteHandler) {
    const app = await openManager(baseRoutes({ ...sourceRoutes("pykrx"), [COLLECT]: collect }))
    await selectSource(app.main, "pykrx")
    const subscribed = await findRegion(app.main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("cell", { name: "005930" }))
    await openMenu(app.main.getByRole("button", { name: "작업" }))
    await eventually(() => app.body.getByRole("menu"))
    await click(app.body.getByRole("menuitem", { name: "일봉 일괄 수집" }))
    await eventually(() => app.body.getByRole("alertdialog"))
    await click(within(app.body.getByRole("alertdialog")).getByRole("button", { name: "수집 실행" }))
    await eventually(() => app.main.getByText("일봉 수집 중…"))
    return app
  }

  async function roundTrip(main: Scope) {
    await click(main.getByRole("tab", { name: "수집 현황" }))
    await eventually(() => main.getByRole("region", { name: "KIS 소스" }))
    await click(main.getByRole("tab", { name: "구독 관리" }))
  }

  it("일봉 수집 중 탭을 다녀와도 «일봉 수집 중…» 과 비활성 «작업» 이 유지되고 POST 는 한 건이다", async () => {
    const pending = deferredResponse()
    const { main, fetchMock } = await startCollect(() => pending.promise)

    await roundTrip(main)

    await eventually(() => main.getByText("일봉 수집 중…"))
    await eventually(() => expect((main.getByRole("button", { name: "작업" }) as HTMLButtonElement).disabled).toBe(true))
    expect(changesOf(fetchMock)).toHaveLength(1)
  })

  it("다른 탭에 있는 동안 끝난 수집의 결과 건수가 돌아온 뒤에도 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await startCollect(() => pending.promise)
    await click(main.getByRole("tab", { name: "수집 현황" }))
    await eventually(() => main.getByRole("region", { name: "KIS 소스" }))

    pending.resolve(jsonResponse(collectDailyBody()))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    await click(main.getByRole("tab", { name: "구독 관리" }))

    await eventually(() => main.getByText("일봉 수집 결과: 성공 8건 · 실패 2건"))
  })

  it("카탈로그 동기화 중에도 같다(실행 중 표시 유지·POST 한 건)", async () => {
    const pending = deferredResponse()
    const route = "/api/upbit/markets/catalog/sync"
    const { main, body, fetchMock } = await openManager(baseRoutes({ ...sourceRoutes("upbit"), [route]: () => pending.promise }))
    await selectSource(main, "upbit")
    await findRegion(main, "카탈로그")
    await openMenu(main.getByRole("button", { name: "작업" }))
    await eventually(() => body.getByRole("menu"))
    await click(body.getByRole("menuitem", { name: "카탈로그 동기화" }))

    await roundTrip(main)

    expect((main.getByLabelText("소스") as HTMLSelectElement).value).toBe("upbit")
    await eventually(() => main.getByText("카탈로그 동기화 중…"))
    expect(changesOf(fetchMock)).toHaveLength(1)
  })
})

describe("소스 전환 중 옛 응답(EDGE-03 같은 꼴)", () => {
  it("KIS 카탈로그 응답이 늦게 와도 지금 고른 소스 화면을 덮지 않는다", async () => {
    const slow = deferredResponse()
    const { main } = await openManager(baseRoutes({ ...sourceRoutes("upbit"), [KIS_CATALOG]: () => slow.promise }))
    await selectSource(main, "upbit")
    const catalog = await findRegion(main, "카탈로그")
    await eventually(() => catalog.getByRole("cell", { name: "KRW-ETH" }))

    slow.resolve(jsonResponse(kisCatalogBody(...KIS_ROWS)))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })

    expect(catalog.queryByRole("cell", { name: "005930" })).toBeNull()
    expect(catalog.getByRole("cell", { name: "KRW-ETH" })).toBeTruthy()
  })
})

describe("뺀 영역·접근성", () => {
  it.each(["kis", ...Object.keys(SOURCES)] as ("kis" | keyof typeof SOURCES)[])(
    "%s 소스에서도 «관측치 보기»·관심 종목·전략 종목 편집은 없다(v3 §8-4, §1, 거시 FRED 행 포함)",
    async (key) => {
      const { main } = await openManager(key === "kis" ? baseRoutes() : baseRoutes(sourceRoutes(key)))
      if (key !== "kis") await selectSource(main, key)
      const catalog = await findRegion(main, "카탈로그")
      await eventually(() => catalog.getByRole("table"))

      expect(main.queryByText(/관측치|관심 종목|전략 종목/)).toBeNull()
      expect(main.queryByRole("button", { name: /관측치|관심|전략/ })).toBeNull()
    }
  )

  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("위반이 없다(axe-core, 색 대비 제외, 해지 확인 대화상자 포함)", { timeout: 15_000 }, async () => {
    const { main, body } = await openManager()
    const subscribed = await findRegion(main, "구독 중 목록")
    await eventually(() => subscribed.getByRole("button", { name: "005930 해지" }))
    await eventually(() => region(main, "카탈로그").getByRole("table"))
    await click(subscribed.getByRole("button", { name: "005930 해지" }))
    await eventually(() => body.getByRole("alertdialog"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
