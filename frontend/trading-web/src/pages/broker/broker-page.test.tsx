import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER_NUMBERED,
  ACCOUNT_LOCAL,
  accountListBody,
  apiErrorBody,
  kisBalanceBody,
  wsHealthModes,
} from "@/test/fixtures/backend-responses"
import { click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"
import { queryKeys } from "@/shared/api/query-keys"
import { formatLocalDateTime } from "@/shared/lib/datetime"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>
type Scope = ReturnType<typeof within>

const BALANCE = "/api/kis/account/balance"
const WS_HEALTH = "/api/kis/ws/health"
const PAPER_ONLY = wsHealthModes({ mode: "paper", status: "CONNECTED", reconnectAttempts: 2 })

const brokerRoutes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_LIVE, ACCOUNT_KIS_PAPER_NUMBERED),
  "/api/v1/accounts/2": ACCOUNT_KIS_PAPER_NUMBERED,
  [WS_HEALTH]: PAPER_ONLY,
  [BALANCE]: kisBalanceBody({}, [
    { ticker: "005930", quantity: "10" },
    { ticker: "000660", quantity: "5" },
  ]),
  ...overrides,
})

async function openBroker(responses: Responses = brokerRoutes(), storage = {}) {
  const app = await renderApp({ path: "/broker", responses, storage })
  const main = within(app.view.getByRole("main"))
  return { ...app, main }
}

const region = (main: Scope, name: string) => within(main.getByRole("region", { name }))

async function findRegion(main: Scope, name: string) {
  await eventually(() => main.getByRole("region", { name }))
  return region(main, name)
}

const balanceCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url]) => String(url).split("?")[0] === BALANCE)

describe("영역·문구(v3 §3, §11 뺀 영역 부재)", () => {
  it("제목·고정 안내 줄·영역 둘(KIS 모의, 연결 계좌)이 있다", async () => {
    const { main } = await openBroker()

    expect(main.getByRole("heading", { level: 1, name: "브로커 연동" })).toBeTruthy()
    expect(main.getByText("연동 계정은 조회와 시세 수신에만 쓰입니다. 실계좌 주문은 지원하지 않습니다.")).toBeTruthy()
    await findRegion(main, "KIS 모의")
    await findRegion(main, "연결 계좌")
  })

  it("연결 계좌 표 열 머리는 v3 §3-4 순서와 같고(작업 열 포함 9개) 좁은 폭에서도 줄지 않는다(EDGE-09)", async () => {
    const { main } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    const headers = accounts.getAllByRole("columnheader").map((header) => header.textContent)

    expect(headers).toEqual([
      "브로커",
      "계좌번호",
      "계좌 구분",
      "예수금",
      "평가금액",
      "보유 종목 수",
      "조회 시각",
      "원장 연결",
      "작업",
    ])
    const table = accounts.getByRole("table")
    expect(table.parentElement?.className).toContain("overflow-x-auto")
    expect(within(table).getAllByRole("row")[1].querySelector("td")?.className).toContain("sticky")
  })

  it("뺀 영역은 렌더되지 않는다: 토스 카드·토큰 상태·재발급·연결 확인·미설정 카드·REST 채널·최근 호출·오류", async () => {
    const { main } = await openBroker()
    const card = await findRegion(main, "KIS 모의")
    await eventually(() => card.getByText("연결됨"))

    expect(main.queryByText(/토스|토큰|재발급|연결 확인|미설정|REST|최근 호출|호출 로그|인증 정보/)).toBeNull()
    expect(main.queryByRole("region", { name: /토스|최근 호출/ })).toBeNull()
    expect(main.queryByRole("button", { name: /재발급|연결 확인/ })).toBeNull()
  })

  // v3 §3-3 «미설정» 카드는 인증 정보 설정 여부를 알려 주는 API 가 없어 만들지 않음, 상태가 바뀌어도(오류·빈·로딩) 안 생김
  const OMITTED = /토스|토큰|재발급|연결 확인|미설정|REST|최근 호출|호출 로그|인증 정보/

  it.each([
    ["연결 상태 응답 실패", { [WS_HEALTH]: () => jsonResponse(apiErrorBody(500, "X"), 500) }],
    ["연결 상태 보고 없음", { [WS_HEALTH]: "[]" }],
    ["연결 계좌 없음", { "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL) }],
    ["계좌 목록 실패", { "/api/v1/accounts": () => jsonResponse(apiErrorBody(500, "X"), 500) }],
  ] as const)("%s 상태에서도 뺀 영역(미설정 카드 등)이 생기지 않는다", async (_name, overrides) => {
    const { main } = await openBroker(brokerRoutes(overrides))
    await findRegion(main, "KIS 모의")
    await findRegion(main, "연결 계좌")
    await eventually(() => {
      expect(main.queryByRole("status")).toBeNull()
    })

    expect(main.queryByText(OMITTED)).toBeNull()
  })

  it("잔고 조회가 실패한 행에서도 미설정 카드 등이 생기지 않는다", async () => {
    const { main } = await openBroker(brokerRoutes({ [BALANCE]: () => jsonResponse(apiErrorBody(502, "KIS_REMOTE"), 502) }))
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))
    await eventually(() => accounts.getByRole("alert"))

    expect(main.queryByText(OMITTED)).toBeNull()
  })
})

describe("비밀값(RULE-11)", () => {
  it("입력 요소가 하나도 없고 렌더 텍스트에 키·토큰 문자열이 없다", async () => {
    const { main } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))
    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))
    await eventually(() => accounts.getByText("500,000원"))

    const root = main.getByRole("heading", { level: 1 }).closest("main") as HTMLElement
    expect(root.querySelectorAll("input, textarea, select, [contenteditable]")).toHaveLength(0)
    expect(root.textContent).not.toMatch(/appkey|appsecret|app_key|secret|token|bearer|authorization/i)
  })

  it("계좌번호는 가운데를 가리고(12345678-01 → 12****78-01) 원문은 어디에도 없다", async () => {
    const { main } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByText("12****78-01"))

    // 글자뿐 아니라 속성(aria-label·title·value)과 `<main>` 밖(상단 바·알림)까지 문서 전체 마크업에서 원문의 앞 8자리가 없어야 함
    expect(document.body.innerHTML).not.toContain("12345678")
    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))
    await eventually(() => accounts.getByText("500,000원"))
    expect(document.body.innerHTML).not.toContain("12345678")
  })

  it("형식 이상 계좌번호는 전체를 가리고, 번호가 없으면 «-»", async () => {
    const odd = ACCOUNT_KIS_PAPER_NUMBERED.replace('"12345678-01"', '"ABC"')
    const none = ACCOUNT_KIS_PAPER_NUMBERED.replace('"externalAccountId":"12345678-01"', '"externalAccountId":null')
      .replace('"id":2,', '"id":6,')
      .replace('"accountName":"KIS 모의"', '"accountName":"번호 없는 모의"')
    const { main } = await openBroker(
      brokerRoutes({ "/api/v1/accounts": accountListBody(odd, none) })
    )
    const accounts = await findRegion(main, "연결 계좌")

    await eventually(() => accounts.getByText("********"))
    const rows = accounts.getAllByRole("row").slice(1)
    expect(within(rows[1]).getAllByRole("cell")[1].textContent).toBe("-")
  })
})

describe("KIS 모의 카드(v3 §3-2, 채널 줄은 시세 WebSocket 만)", () => {
  it("paper 모드의 상태·마지막 연결 시각·재연결 시도 횟수를 보인다(live 줄은 이 카드에 없다)", async () => {
    const { main } = await openBroker(
      brokerRoutes({
        [WS_HEALTH]: wsHealthModes(
          { mode: "paper", status: "RECONNECTING", lastConnectedAt: "2026-11-15T01:00:00Z", reconnectAttempts: 3 },
          { mode: "live", status: "DISCONNECTED" }
        ),
      })
    )

    const card = await findRegion(main, "KIS 모의")
    await eventually(() => card.getByText("재연결 중"))

    const line = card.getByRole("group", { name: "시세 WebSocket" })
    expect(within(line).getByText("재연결 중")).toBeTruthy()
    expect(within(line).getByText(`마지막 연결 ${formatLocalDateTime("2026-11-15T01:00:00Z")}`)).toBeTruthy()
    expect(within(line).getByText("재연결 시도 3회")).toBeTruthy()
    expect(card.queryByText("끊김")).toBeNull()
  })

  it("연결한 적 없으면 마지막 연결은 «-»", async () => {
    const { main } = await openBroker(
      brokerRoutes({ [WS_HEALTH]: wsHealthModes({ mode: "paper", status: "DISCONNECTED", lastConnectedAt: null }) })
    )

    const card = await findRegion(main, "KIS 모의")
    await eventually(() => card.getByText("끊김"))

    expect(card.getByText("마지막 연결 -")).toBeTruthy()
  })

  it("paper 보고가 없으면 «보고된 연결이 없습니다»", async () => {
    const { main } = await openBroker(brokerRoutes({ [WS_HEALTH]: wsHealthModes({ mode: "live", status: "CONNECTED" }) }))

    const card = await findRegion(main, "KIS 모의")

    await eventually(() => card.getByText("보고된 연결이 없습니다"))
  })

  it("로딩(응답 보류) 중에는 자리 표시를 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openBroker(brokerRoutes({ [WS_HEALTH]: () => pending.promise }))

    const card = await findRegion(main, "KIS 모의")

    expect(card.getByRole("status")).toBeTruthy()
  })

  it("실패하면 «다시 시도» 로 다시 요청한다", async () => {
    let failing = true
    const { main, fetchMock } = await openBroker(
      brokerRoutes({
        [WS_HEALTH]: () => (failing ? jsonResponse(apiErrorBody(500, "X"), 500) : jsonResponse(PAPER_ONLY)),
      })
    )
    const card = await findRegion(main, "KIS 모의")
    await eventually(() => card.getByRole("alert"))
    // v3 §3-7 B 에러 문구
    expect(card.getByText("연동 상태를 불러오지 못했습니다")).toBeTruthy()
    const before = fetchMock.mock.calls.filter(([url]) => String(url) === WS_HEALTH).length

    failing = false
    await click(card.getByRole("button", { name: "다시 시도" }))

    await eventually(() => card.getByText("연결됨"))
    expect(fetchMock.mock.calls.filter(([url]) => String(url) === WS_HEALTH).length).toBeGreaterThan(before)
  })
})

describe("연결 계좌 표(v3 §3-4·5)", () => {
  it("KIS 모의 로컬 계좌마다 한 행: 브로커·계좌 구분 배지·마스킹 번호·원장 연결 계좌명, 잔고 칸은 «-»(LOCAL·실계좌 행 없음)", async () => {
    const { main } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    const rows = accounts.getAllByRole("row").slice(1)

    expect(rows).toHaveLength(1)
    const cells = within(rows[0]).getAllByRole("cell").map((cell) => cell.textContent)
    expect(cells.slice(0, 8)).toEqual(["KIS", "12****78-01", "모의", "-", "-", "-", "-", "KIS 모의"])
  })

  it("KIS 모의 계좌가 없으면 «연결된 계좌가 없습니다»", async () => {
    const { main } = await openBroker(
      brokerRoutes({ "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_LIVE) })
    )

    const accounts = await findRegion(main, "연결 계좌")

    await eventually(() => accounts.getByText("연결된 계좌가 없습니다"))
  })

  it("로딩(계좌 목록 응답 보류) 중에는 자리 표시를 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openBroker(brokerRoutes({ "/api/v1/accounts": () => pending.promise }))

    const accounts = await findRegion(main, "연결 계좌")

    expect(accounts.getByRole("status")).toBeTruthy()
  })

  it("계좌 목록 실패는 영역 에러 + «다시 시도»", async () => {
    const { main } = await openBroker(
      brokerRoutes({ "/api/v1/accounts": () => jsonResponse(apiErrorBody(500, "X"), 500) })
    )

    const accounts = await findRegion(main, "연결 계좌")

    await eventually(() => accounts.getByRole("alert"))
    expect(accounts.getByRole("button", { name: "다시 시도" })).toBeTruthy()
  })
})

describe("KIS 잔고 조회(RISK-08: 누를 때만, 자동 폴링 없음)", () => {
  it("화면에 들어와 표가 그려져도 잔고 요청은 0건이다", async () => {
    const { main, fetchMock } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    expect(balanceCalls(fetchMock)).toHaveLength(0)
  })

  it("«조회» 한 번에 요청 1건(accountId·mode=PAPER)이고 값은 서버 문자열 그대로(예수금·평가금액·보유 종목 수·조회 시각)", async () => {
    const { main, fetchMock } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))

    await eventually(() => accounts.getByText("500,000원"))
    expect(balanceCalls(fetchMock)).toHaveLength(1)
    expect(String(balanceCalls(fetchMock)[0][0])).toBe(`${BALANCE}?accountId=2&mode=PAPER`)
    const cells = within(accounts.getAllByRole("row")[1]).getAllByRole("cell").map((cell) => cell.textContent)
    expect(cells.slice(3, 7)).toEqual(["500,000원", "710,000원", "2", formatLocalDateTime("2026-11-15T01:05:06+09:00")])
    // 조회한 뒤에는 같은 단추가 «다시 조회»
    expect(accounts.getByRole("button", { name: "KIS 모의 다시 조회" })).toBeTruthy()
  })

  it("금액은 숫자 토큰 원문 그대로(20자리 정수·소수 자리 보존)", async () => {
    const body = kisBalanceBody()
      .replace('"cashBalance":500000', '"cashBalance":12345678901234567890.12')
      .replace('"marketValue":710000,', '"marketValue":1234.5000,')
    const { main } = await openBroker(brokerRoutes({ [BALANCE]: body }))
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))

    await eventually(() => accounts.getByText("12,345,678,901,234,567,890.12원"))
    expect(accounts.getByText("1,234.5000원")).toBeTruthy()
  })

  it("조회 결과는 계좌·포지션 화면의 대사와 같은 Query 키에 담긴다(요청 공유)", async () => {
    const { main, queryClient } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))

    await eventually(() => accounts.getByText("500,000원"))
    // 결과와 «조회를 시작한 때 체결 수» 가 한 값으로 담김(체결 안내 기준점, shared-balance-baseline.test)
    expect(queryClient.getQueryData(queryKeys.kisBalance(2))).toMatchObject({
      balance: { cashBalance: "500000" },
      executionCountAtFetch: 0,
    })
  })

  it("조회 중에는 단추가 비활성이고 연타해도 요청 1건이다", async () => {
    const pending = deferredResponse()
    const { main, fetchMock } = await openBroker(brokerRoutes({ [BALANCE]: () => pending.promise }))
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))
    const button = accounts.getByRole("button", { name: "KIS 모의 조회" })

    await click(button)
    await click(button)

    expect(balanceCalls(fetchMock)).toHaveLength(1)
    expect((accounts.getByRole("button", { name: "KIS 모의 조회 중" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("실패하면 그 행에 오류 줄과 «다시 시도», 다시 시도하면 값이 채워진다(행 밖 영역은 그대로)", async () => {
    let failing = true
    const { main, fetchMock } = await openBroker(
      brokerRoutes({
        [BALANCE]: () => (failing ? jsonResponse(apiErrorBody(502, "KIS_REMOTE"), 502) : jsonResponse(kisBalanceBody())),
      })
    )
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))
    await eventually(() => accounts.getByRole("alert"))
    expect(accounts.getByText("조회 실패")).toBeTruthy()

    failing = false
    await click(accounts.getByRole("button", { name: "다시 시도" }))

    await eventually(() => accounts.getByText("500,000원"))
    expect(balanceCalls(fetchMock)).toHaveLength(2)
  })

  it("EDGE-03: 한 계좌의 응답은 그 계좌 행에만 들어간다(다른 KIS 모의 계좌 행은 «-»)", async () => {
    const second = ACCOUNT_KIS_PAPER_NUMBERED.replace('"id":2,', '"id":6,')
      .replace('"accountName":"KIS 모의"', '"accountName":"두번째 모의"')
      .replace('"12345678-01"', '"87654321-02"')
    const pending = deferredResponse()
    const { main } = await openBroker(
      brokerRoutes({
        "/api/v1/accounts": accountListBody(ACCOUNT_KIS_PAPER_NUMBERED, second),
        [BALANCE]: (url) => (url.includes("accountId=2") ? pending.promise : jsonResponse(kisBalanceBody())),
      })
    )
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))
    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))

    await click(accounts.getByRole("button", { name: "두번째 모의 조회" }))
    await eventually(() => within(accounts.getAllByRole("row")[2]).getByText("500,000원"))

    expect(within(accounts.getAllByRole("row")[1]).queryByText("500,000원")).toBeNull()
    pending.resolve(jsonResponse(kisBalanceBody().replace('"cashBalance":500000', '"cashBalance":111')))
    await eventually(() => within(accounts.getAllByRole("row")[1]).getByText("111원"))
    expect(within(accounts.getAllByRole("row")[2]).getByText("500,000원")).toBeTruthy()
  })
})

describe("행 작업 «계좌·포지션에서 보기»", () => {
  it("그 계좌를 선택하고 계좌·포지션 화면으로 이동한다", async () => {
    const { main, view } = await openBroker(brokerRoutes(), { selectedAccountId: "1" })
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))

    await click(accounts.getByRole("link", { name: "KIS 모의 계좌·포지션에서 보기" }))

    await eventually(() => view.getByRole("heading", { level: 1, name: "계좌·포지션" }))
    expect(localStorage.getItem("selectedAccountId")).toBe("2")
  })
})

describe("접근성", () => {
  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("위반이 없다(axe-core, 색 대비 제외)", { timeout: 15_000 }, async () => {
    const { main } = await openBroker()
    const accounts = await findRegion(main, "연결 계좌")
    await eventually(() => accounts.getByRole("table"))
    await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))
    await eventually(() => accounts.getByText("500,000원"))
    await eventually(() => region(main, "KIS 모의").getByText("연결됨"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
