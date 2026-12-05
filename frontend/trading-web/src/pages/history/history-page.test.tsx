import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER,
  executionItem,
  listBody,
  orderItem,
} from "@/test/fixtures/backend-responses"
import { chooseOption, changeText, click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// devkit:test-change step-5 리뷰 P04·P10·P15 기간 기댓값을 KST 글자로 못박고, 50ms 고정 대기를 진행 중 요청이 없어질 때까지의 대기로 바꾸며 «조회를 눌러야 나감» 단언을 더함(모두 강화)
type Responses = Record<string, RouteHandler | string>
type Scope = ReturnType<typeof within>

const ORDERS = "/api/v1/accounts/1/orders"
const CREATED_AT = new Date(2026, 10, 15, 10, 20, 30).toISOString()

const COLUMNS = [
  "주문번호",
  "주문시각",
  "종목",
  "구분",
  "유형",
  "조건",
  "주문수량",
  "체결수량",
  "지정가",
  "평균체결가",
  "수수료",
  "상태",
]

const order = (orderId: number, overrides: Record<string, string> = {}) =>
  orderItem({ orderId: String(orderId), createdAt: `"${CREATED_AT}"`, ...overrides })

const filledBuy = order(7, {
  orderStatus: '"FILLED"',
  quantity: "10",
  filledQuantity: "10",
  avgFilledPrice: "71000.5000",
  fee: "12.5",
})
const pendingSell = order(9, { orderSide: '"SELL"', orderType: '"MARKET"', limitPrice: "null" })

/** 목록을 주면 그대로 응답하고 요청 주소를 모아 둔다 */
function ordersRoute(items: string[]) {
  const urls: string[] = []
  const handler: RouteHandler = (url) => {
    urls.push(url)
    return jsonResponse(listBody(...items))
  }
  return { handler, urls }
}

async function openHistory(responses: Responses = { [ORDERS]: listBody(filledBuy, pendingSell) }, storage = {}) {
  const app = await renderApp({ path: "/history", responses, storage })
  const main = within(app.view.getByRole("main"))
  return { ...app, main }
}

const region = (main: Scope, name: string) => within(main.getByRole("region", { name }))

async function findHistory(main: Scope) {
  await eventually(() => main.getByRole("region", { name: "주문 이력" }))
  return region(main, "주문 이력")
}

async function findTable(main: Scope) {
  const history = await findHistory(main)
  await eventually(() => history.getByRole("table"))
  return history
}

const filterForm = (main: Scope) => within(main.getByRole("form", { name: "주문 필터" }))

const ordersGets = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith(ORDERS))

const paramsOf = (url: string) => Object.fromEntries(new URL(url, "http://host").searchParams)

describe("영역·열 머리·문구(v3 §7, §11 뺀 영역 부재)", () => {
  it("제목과 필터(기간·종목·구분·상태, 조회·초기화)·주문 이력 영역이 있다", async () => {
    const { main } = await openHistory()

    expect(main.getByRole("heading", { level: 1, name: "거래 내역" })).toBeTruthy()
    await eventually(() => filterForm(main))
    const form = filterForm(main)
    for (const label of ["시작일", "종료일", "종목", "구분", "상태"]) {
      expect(form.getByLabelText(label)).toBeTruthy()
    }
    expect(form.getByRole("button", { name: "조회" })).toBeTruthy()
    expect(form.getByRole("button", { name: "초기화" })).toBeTruthy()
    await findHistory(main)
  })

  it("표 열 머리가 정의 12개와 같다", async () => {
    const { main } = await openHistory()

    const history = await findTable(main)
    expect(history.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(COLUMNS)
  })

  it("행을 서버 값 그대로 보이고(수량·금액 자리 구분만), 값이 없으면 «-» 다", async () => {
    const { main } = await openHistory()

    const history = await findTable(main)
    const rows = history.getAllByRole("row").slice(1)
    expect(within(rows[0]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "9",
      "2026-11-15 10:20:30",
      "005930",
      "매도",
      "시장가",
      "DAY",
      "10",
      "0",
      "-",
      "-",
      "0",
      "접수",
    ])
    expect(within(rows[1]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "7",
      "2026-11-15 10:20:30",
      "005930",
      "매수",
      "지정가",
      "DAY",
      "10",
      "10",
      "71,000.5000",
      "71,000.5000",
      "12.5",
      "체결 완료",
    ])
  })

  it("매수·매도는 tone 으로도 구분되고 글자를 함께 둔다(RULE-05)", async () => {
    const { main } = await openHistory()

    const history = await findTable(main)
    expect(history.getByText("매수").className).toContain("text-tone-buy")
    expect(history.getByText("매도").className).toContain("text-tone-sell")
  })

  it("뺀 영역은 렌더되지 않는다: KPI 5개·합계 행·체결 이력/종목별 손익 탭·출처·전략·사유·메모", async () => {
    const { main } = await openHistory()

    await findTable(main)
    expect(main.queryByRole("tab")).toBeNull()
    expect(main.queryByText(/체결 이력|종목별 손익|체결 건수|총 매수금액|순현금흐름|전략 자동 비중/)).toBeNull()
    expect(main.queryByText(/합계/)).toBeNull()
    expect(main.queryByRole("columnheader", { name: /출처|전략명|사유|메모/ })).toBeNull()
    expect(main.queryByLabelText(/출처|전략/)).toBeNull()
  })
})

describe("필터 → 요청(v3 §7-1)", () => {
  it("처음에는 필터 없이 한 번 요청한다", async () => {
    const { main, fetchMock } = await openHistory()

    await findTable(main)
    expect(ordersGets(fetchMock)).toEqual([ORDERS])
  })

  it("기간·종목·상태가 서버 파라미터(createdFrom·createdTo·ticker·status)로 나간다", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)

    await changeText(form.getByLabelText("시작일"), "2026-11-01")
    await changeText(form.getByLabelText("종료일"), "2026-11-15")
    await changeText(form.getByLabelText("종목"), " 005930 ")
    await chooseOption(form.getByLabelText("상태") as HTMLSelectElement, "FILLED")
    await click(form.getByRole("button", { name: "조회" }))

    await eventually(() => expect(urls).toHaveLength(2))
    expect(paramsOf(urls[1])).toEqual({
      // 시험 시간대는 Asia/Seoul 고정(src/test/global-timezone.ts), 현지 0시·그날 끝의 KST 값
      createdFrom: "2026-10-31T15:00:00.000Z",
      createdTo: "2026-11-15T14:59:59.999Z",
      ticker: "005930",
      status: "FILLED",
    })
  })

  it("값을 바꾸기만 해서는 요청하지 않고 «조회» 를 눌러야 나간다", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main, queryClient } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)

    await changeText(form.getByLabelText("종목"), "000660")
    // 입력이 화면에 반영되고 진행 중인 요청이 없을 때까지 기다린 뒤 판정, 자동 조회가 시작됐다면 여기서 요청 수가 늘어 있음
    await eventually(() => expect((form.getByLabelText("종목") as HTMLInputElement).value).toBe("000660"))
    await eventually(() => expect(queryClient.isFetching()).toBe(0))
    expect(urls).toHaveLength(1)

    await click(form.getByRole("button", { name: "조회" }))

    await eventually(() => expect(urls).toHaveLength(2))
    expect(paramsOf(urls[1])).toEqual({ ticker: "000660" })
  })

  it("같은 조건으로 «조회» 를 다시 누르면 다시 요청한다", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)

    await click(filterForm(main).getByRole("button", { name: "조회" }))

    await eventually(() => expect(urls).toHaveLength(2))
  })

  it("구분(매수·매도)은 요청 없이 받은 목록에서 거른다", async () => {
    const { handler, urls } = ordersRoute([filledBuy, pendingSell])
    const { main } = await openHistory({ [ORDERS]: handler })
    const history = await findTable(main)

    await chooseOption(filterForm(main).getByLabelText("구분") as HTMLSelectElement, "SELL")

    await eventually(() => expect(history.getAllByRole("row")).toHaveLength(2))
    expect(within(history.getAllByRole("row")[1]).getAllByRole("cell")[0].textContent).toBe("9")
    expect(urls).toHaveLength(1)
  })

  it("«조회» 를 눌러도 구분은 요청 파라미터에 실리지 않는다", async () => {
    const { handler, urls } = ordersRoute([filledBuy, pendingSell])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)

    await chooseOption(form.getByLabelText("구분") as HTMLSelectElement, "BUY")
    await click(form.getByRole("button", { name: "조회" }))

    await eventually(() => expect(urls).toHaveLength(2))
    expect(paramsOf(urls[1])).toEqual({})
  })

  it("시작일이 종료일보다 늦으면 안내만 보이고 요청하지 않는다", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)

    await changeText(form.getByLabelText("시작일"), "2026-11-15")
    await changeText(form.getByLabelText("종료일"), "2026-11-01")
    await click(form.getByRole("button", { name: "조회" }))

    await eventually(() => form.getByText("시작일이 종료일보다 늦을 수 없습니다"))
    expect(urls).toHaveLength(1)
  })

  it("날짜를 고치면 «조회» 를 다시 누르지 않아도 기간 오류 문구가 바로 사라진다(FE41)", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)
    await changeText(form.getByLabelText("시작일"), "2026-11-15")
    await changeText(form.getByLabelText("종료일"), "2026-11-01")
    await click(form.getByRole("button", { name: "조회" }))
    await eventually(() => form.getByText("시작일이 종료일보다 늦을 수 없습니다"))

    await changeText(form.getByLabelText("종료일"), "2026-11-20")

    await eventually(() => expect(form.queryByText("시작일이 종료일보다 늦을 수 없습니다")).toBeNull())
    expect(form.queryByRole("alert")).toBeNull()
    expect(urls).toHaveLength(1)
  })

  it("날짜 칸은 연도 4자리까지만 받도록 최댓값(9999-12-31)이 걸려 있다", async () => {
    const { main } = await openHistory()
    await findTable(main)
    const form = filterForm(main)

    expect(form.getByLabelText("시작일").getAttribute("max")).toBe("9999-12-31")
    expect(form.getByLabelText("종료일").getAttribute("max")).toBe("9999-12-31")
  })

  it("5자리 연도를 넣고 «조회» 를 누르면 요청 없이 안내 문구가 보이고, 고치면 문구가 사라진 뒤 조회가 나간다", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)
    await changeText(form.getByLabelText("시작일"), "20261-11-01")

    await click(form.getByRole("button", { name: "조회" }))

    await eventually(() => form.getByText("시작일은 YYYY-MM-DD 형식의 실제 날짜여야 합니다"))
    expect(urls).toHaveLength(1)

    await changeText(form.getByLabelText("시작일"), "2026-11-01")
    await eventually(() => expect(form.queryByRole("alert")).toBeNull())
    await click(form.getByRole("button", { name: "조회" }))

    await eventually(() => expect(urls).toHaveLength(2))
    expect(paramsOf(urls[1]).createdFrom).toBe("2026-10-31T15:00:00.000Z")
  })

  it("«초기화» 는 입력을 비우고 필터 없이 다시 요청한다", async () => {
    const { handler, urls } = ordersRoute([filledBuy])
    const { main } = await openHistory({ [ORDERS]: handler })
    await findTable(main)
    const form = filterForm(main)
    await changeText(form.getByLabelText("종목"), "000660")
    await click(form.getByRole("button", { name: "조회" }))
    await eventually(() => expect(urls).toHaveLength(2))

    await click(form.getByRole("button", { name: "초기화" }))

    await eventually(() => expect(urls).toHaveLength(3))
    expect(paramsOf(urls[2])).toEqual({})
    expect((form.getByLabelText("종목") as HTMLInputElement).value).toBe("")
  })
})

describe("페이지(20건씩, 서버 페이징 없음)", () => {
  const manyOrders = Array.from({ length: 45 }, (_, index) => order(index + 1))

  // devkit:test-change 부하 속 전체 스위트에서 표 60행을 세 번 그리는 이 시험이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("45건이면 20·20·5 로 나뉘고 «총 45건» 과 쪽 번호를 보인다", { timeout: 15_000 }, async () => {
    const { main } = await openHistory({ [ORDERS]: listBody(...manyOrders) })
    const history = await findTable(main)

    expect(history.getAllByRole("row")).toHaveLength(21)
    expect(history.getByText("1 / 3 페이지 · 총 45건")).toBeTruthy()
    // 최신(주문번호 큰 것)이 위
    expect(within(history.getAllByRole("row")[1]).getAllByRole("cell")[0].textContent).toBe("45")

    await click(history.getByRole("button", { name: "다음" }))
    await eventually(() => history.getByText("2 / 3 페이지 · 총 45건"))
    expect(history.getAllByRole("row")).toHaveLength(21)

    await click(history.getByRole("button", { name: "다음" }))
    await eventually(() => history.getByText("3 / 3 페이지 · 총 45건"))
    expect(history.getAllByRole("row")).toHaveLength(6)
    expect((history.getByRole("button", { name: "다음" }) as HTMLButtonElement).disabled).toBe(true)

    await click(history.getByRole("button", { name: "이전" }))
    await eventually(() => history.getByText("2 / 3 페이지 · 총 45건"))
  })

  it("첫 쪽에서는 «이전» 이 꺼져 있다", async () => {
    const { main } = await openHistory({ [ORDERS]: listBody(...manyOrders) })
    const history = await findTable(main)

    expect((history.getByRole("button", { name: "이전" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("구분 필터를 바꾸면 1쪽으로 돌아가고 건수가 걸러진 목록 기준이다", async () => {
    const mixed = [
      ...Array.from({ length: 30 }, (_, index) => order(index + 1)),
      ...Array.from({ length: 5 }, (_, index) => order(index + 100, { orderSide: '"SELL"' })),
    ]
    const { main } = await openHistory({ [ORDERS]: listBody(...mixed) })
    const history = await findTable(main)
    await click(history.getByRole("button", { name: "다음" }))
    await eventually(() => history.getByText("2 / 2 페이지 · 총 35건"))

    await chooseOption(filterForm(main).getByLabelText("구분") as HTMLSelectElement, "SELL")

    await eventually(() => history.getByText("1 / 1 페이지 · 총 5건"))
  })
})

describe("행 펼침: 연결 체결(체결은 여기서만, DEC-07)", () => {
  const EXECUTIONS = `${ORDERS}/7/executions`

  it("펼치기 전에는 체결을 요청하지 않고, 펼칠 때 그 주문 한 건만 요청한다", async () => {
    const { main, fetchMock } = await openHistory({
      [ORDERS]: listBody(filledBuy, pendingSell),
      [EXECUTIONS]: listBody(executionItem()),
    })
    const history = await findTable(main)
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/executions"))).toHaveLength(0)

    await click(history.getByRole("button", { name: "주문 7 체결 보기" }))

    await eventually(() => history.getByText("31"))
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).includes("/executions")).map(([url]) => String(url))
    ).toEqual([EXECUTIONS])
  })

  it("체결 목록 열 머리(체결번호·체결시각·수량·체결가)와 값을 서버 값 그대로 보인다", async () => {
    const { main } = await openHistory({
      [ORDERS]: listBody(filledBuy),
      [EXECUTIONS]: listBody(
        executionItem({ executedAt: `"${CREATED_AT}"` }),
        executionItem({ executionId: "32", executedQuantity: "1E-8", executedPrice: "70000" })
      ),
    })
    const history = await findTable(main)

    await click(history.getByRole("button", { name: "주문 7 체결 보기" }))

    const executions = await eventually(() => history.getByRole("region", { name: "주문 7 체결" })).then(() =>
      region(history, "주문 7 체결")
    )
    await eventually(() => executions.getByRole("table"))
    expect(executions.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "체결번호",
      "체결시각",
      "수량",
      "체결가",
    ])
    const rows = executions.getAllByRole("row").slice(1)
    expect(within(rows[0]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "31",
      "2026-11-15 10:20:30",
      "4.5",
      "71,000.5000",
    ])
    expect(within(rows[1]).getAllByRole("cell")[2].textContent).toBe("0.00000001")
  })

  it("펼침 버튼은 aria-expanded 로 상태를 알리고 다시 누르면 접힌다", async () => {
    const { main } = await openHistory({
      [ORDERS]: listBody(filledBuy),
      [EXECUTIONS]: listBody(executionItem()),
    })
    const history = await findTable(main)
    const toggle = history.getByRole("button", { name: "주문 7 체결 보기" })
    expect(toggle.getAttribute("aria-expanded")).toBe("false")

    await click(toggle)
    await eventually(() => history.getByRole("region", { name: "주문 7 체결" }))
    expect(toggle.getAttribute("aria-expanded")).toBe("true")

    await click(toggle)
    expect(history.queryByRole("region", { name: "주문 7 체결" })).toBeNull()
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
  })

  it("체결이 없으면 «체결 없음»", async () => {
    const { main } = await openHistory({ [ORDERS]: listBody(filledBuy), [EXECUTIONS]: "[]" })
    const history = await findTable(main)

    await click(history.getByRole("button", { name: "주문 7 체결 보기" }))

    await eventually(() => history.getByText("체결 없음"))
  })

  it("체결 요청이 실패하면 오류와 «다시 시도» 가 뜨고 누르면 다시 요청한다", async () => {
    let calls = 0
    const { main } = await openHistory({
      [ORDERS]: listBody(filledBuy),
      [EXECUTIONS]: () => {
        calls += 1
        return calls === 1 ? jsonResponse("{}", 500) : jsonResponse(listBody(executionItem()))
      },
    })
    const history = await findTable(main)
    await click(history.getByRole("button", { name: "주문 7 체결 보기" }))
    const executions = await eventually(() => history.getByRole("alert")).then(() => region(history, "주문 7 체결"))

    await click(executions.getByRole("button", { name: "다시 시도" }))

    await eventually(() => executions.getByText("31"))
    expect(calls).toBe(2)
  })

  it("로딩 중에는 불러오는 중 표시만 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openHistory({
      [ORDERS]: listBody(filledBuy),
      [EXECUTIONS]: () => pending.promise,
    })
    const history = await findTable(main)

    await click(history.getByRole("button", { name: "주문 7 체결 보기" }))

    const executions = await eventually(() => history.getByRole("region", { name: "주문 7 체결" })).then(() =>
      region(history, "주문 7 체결")
    )
    expect(executions.getByRole("status")).toBeTruthy()
  })
})

describe("CSV 내려받기(AS-08)", () => {
  function stubDownload() {
    const blobs: Blob[] = []
    const names: string[] = []
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (blob: Blob) => {
          blobs.push(blob)
          return "blob:fake"
        },
        revokeObjectURL: () => undefined,
      })
    )
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    return { blobs, names }
  }

  const bodyOf = async (blob: Blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    return { bom: [...bytes.slice(0, 3)], text: new TextDecoder().decode(bytes.slice(3)) }
  }

  it("버튼 옆에 «N건 내보내기» 를 보이고, 누르면 원문 문자열 그대로 UTF-8 BOM CSV 를 내려받는다", async () => {
    const { blobs, names } = stubDownload()
    const { main } = await openHistory({
      [ORDERS]: listBody(
        order(7, { quantity: "12345678901234567890.12", filledQuantity: "1E-8", fee: "0.0100", ticker: '"=1+1"' })
      ),
    })
    const history = await findTable(main)
    expect(history.getByText("1건 내보내기")).toBeTruthy()

    await click(history.getByRole("button", { name: "CSV 내려받기" }))

    expect(blobs).toHaveLength(1)
    expect(names[0]).toMatch(/^orders-.*\.csv$/)
    const { bom, text } = await bodyOf(blobs[0])
    expect(bom).toEqual([0xef, 0xbb, 0xbf])
    expect(text).toBe(
      `${COLUMNS.join(",")}\r\n` +
        `7,${CREATED_AT},'=1+1,BUY,LIMIT,DAY,12345678901234567890.12,0.00000001,71000.5000,,0.0100,PENDING\r\n`
    )
  })

  it("내려받는 범위는 화면 페이지가 아니라 필터에 걸린 전체 행이다", async () => {
    const { blobs } = stubDownload()
    const { main } = await openHistory({
      [ORDERS]: listBody(...Array.from({ length: 45 }, (_, index) => order(index + 1))),
    })
    const history = await findTable(main)
    expect(history.getByText("45건 내보내기")).toBeTruthy()

    await click(history.getByRole("button", { name: "CSV 내려받기" }))

    const { text } = await bodyOf(blobs[0])
    expect(text.split("\r\n")).toHaveLength(47)
  })

  it("구분 필터가 걸려 있으면 걸러진 행만 내려받는다", async () => {
    const { blobs } = stubDownload()
    const { main } = await openHistory({ [ORDERS]: listBody(filledBuy, pendingSell) })
    const history = await findTable(main)
    await chooseOption(filterForm(main).getByLabelText("구분") as HTMLSelectElement, "SELL")
    await eventually(() => history.getByText("1건 내보내기"))

    await click(history.getByRole("button", { name: "CSV 내려받기" }))

    const { text } = await bodyOf(blobs[0])
    expect(text.split("\r\n")).toHaveLength(3)
    expect(text).toContain("SELL")
    expect(text).not.toContain("BUY")
  })

  it("내보낼 행이 없으면 버튼이 꺼져 있다", async () => {
    const { main } = await openHistory({ [ORDERS]: "[]" })
    const history = await findHistory(main)
    await eventually(() => history.getByText("조건에 맞는 내역이 없습니다"))

    expect((history.getByRole("button", { name: "CSV 내려받기" }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe("4상태·계좌 전환·접근성", () => {
  it("불러오는 동안은 제목과 로딩 표시만 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openHistory({ [ORDERS]: () => pending.promise })

    const history = await findHistory(main)

    expect(history.getByRole("status")).toBeTruthy()
    expect(history.queryByRole("table")).toBeNull()
  })

  it("받은 주문이 없으면 «조건에 맞는 내역이 없습니다»", async () => {
    const { main } = await openHistory({ [ORDERS]: "[]" })

    const history = await findHistory(main)

    await eventually(() => history.getByText("조건에 맞는 내역이 없습니다"))
    expect(history.queryByRole("table")).toBeNull()
  })

  it("구분 필터로 모두 걸러져도 빈 상태 문구를 보인다", async () => {
    const { main } = await openHistory({ [ORDERS]: listBody(filledBuy) })
    const history = await findTable(main)

    await chooseOption(filterForm(main).getByLabelText("구분") as HTMLSelectElement, "SELL")

    await eventually(() => history.getByText("조건에 맞는 내역이 없습니다"))
  })

  it("요청이 실패하면 «다시 시도» 가 뜨고 누르면 다시 요청해 표가 나온다", async () => {
    let calls = 0
    const { main } = await openHistory({
      [ORDERS]: () => {
        calls += 1
        return calls === 1 ? jsonResponse("{}", 500) : jsonResponse(listBody(filledBuy))
      },
    })
    const history = await findHistory(main)
    await eventually(() => history.getByRole("alert"))

    await click(history.getByRole("button", { name: "다시 시도" }))

    await eventually(() => history.getByRole("table"))
    expect(calls).toBe(2)
  })

  it("좁은 폭 대비: 가로 스크롤 틀 + 첫 열 고정, 열은 줄지 않는다(EDGE-09)", async () => {
    const { main } = await openHistory()

    const history = await findTable(main)
    const table = history.getAllByRole("table")[0]
    expect(table.closest("[data-slot='table-container']")?.className).toContain("overflow-x-auto")
    const headers = history.getAllByRole("columnheader")
    expect(headers[0].className).toContain("sticky")
    expect(headers).toHaveLength(COLUMNS.length)
  })

  it("계좌를 바꾸는 중 옛 계좌의 늦은 응답이 새 계좌 화면을 덮지 않는다(EDGE-03)", async () => {
    const oldAccount = deferredResponse()
    const { view, main, queryClient } = await openHistory({
      [ORDERS]: () => oldAccount.promise,
      "/api/v1/accounts/2/orders": listBody(order(55, { ticker: '"000660"' })),
    })
    const header = within(view.getByRole("banner"))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))

    await chooseOption(header.getByRole("combobox", { name: "계좌" }), "2")
    await eventually(() => main.getByText("000660"))
    oldAccount.resolve(jsonResponse(listBody(order(7, { ticker: '"005930"' }))))
    // 옛 응답이 처리돼 진행 중인 요청이 없어질 때까지 기다린 뒤 판정(고정 시간 대기 아님)
    await eventually(() => expect(queryClient.isFetching()).toBe(0))

    expect(main.queryByText("005930")).toBeNull()
    expect(main.getByText("000660")).toBeTruthy()
  })

  it("계좌가 없으면 «계좌 없음» 으로 끝나고 주문 요청을 보내지 않는다", async () => {
    const { main, fetchMock } = await openHistory({ "/api/v1/accounts": "[]" })

    await eventually(() => main.getByText("계좌 없음"))
    expect(ordersGets(fetchMock)).toEqual([])
  })

  it("KIS 모의 계좌에서도 같은 화면을 쓴다(주문 목록은 계좌 단위)", async () => {
    const { main } = await openHistory(
      { "/api/v1/accounts/2/orders": listBody(order(8)), "/api/v1/accounts/2": ACCOUNT_KIS_PAPER },
      { selectedAccountId: "2" }
    )

    await findTable(main)
  })

  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("접근성: 표·필터·펼침까지 위반이 없다(axe-core, 색 대비 제외)", { timeout: 15_000 }, async () => {
    const { main } = await openHistory({
      [ORDERS]: listBody(filledBuy, pendingSell),
      [`${ORDERS}/7/executions`]: listBody(executionItem()),
    })
    const history = await findTable(main)
    await click(history.getByRole("button", { name: "주문 7 체결 보기" }))
    await eventually(() => history.getByRole("table", { name: "주문 7 체결 목록" }))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
