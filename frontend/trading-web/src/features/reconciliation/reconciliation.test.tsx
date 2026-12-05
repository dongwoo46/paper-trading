import { within } from "@testing-library/dom"
import axe from "axe-core"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER_NUMBERED,
  ACCOUNT_LOCAL,
  EXECUTION_EVENT_DATA,
  kisBalanceBody,
  listBody,
  position,
} from "@/test/fixtures/backend-responses"
import { FakeEventSource } from "@/test/fake-event-source"
import { click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

const BALANCE = "/api/kis/account/balance"
const NOTICE = "불일치는 자동으로 고치지 않습니다. 원인을 확인한 뒤 처리하세요."

// 로컬: 005930(10)·035420(3), KIS: 000660(5)·035420(12.5000)
const kisRoutes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts/2": ACCOUNT_KIS_PAPER_NUMBERED,
  "/api/v1/accounts/2/positions": listBody(
    position({ ticker: '"005930"', quantity: "10" }),
    position({ ticker: '"035420"', quantity: "3" })
  ),
  "/api/accounts/2/daily-balances": "[]",
  [BALANCE]: kisBalanceBody(
    { missingInLocal: ["000660"], missingInKis: ["005930"], quantityMismatch: ["035420"] },
    [
      { ticker: "000660", quantity: "5" },
      { ticker: "035420", quantity: "12.5000" },
    ]
  ),
  ...overrides,
})

async function openReconciliation(responses: Responses = kisRoutes()) {
  const app = await renderApp({
    path: "/accounts",
    responses,
    storage: { selectedAccountId: "2" },
  })
  const main = within(app.view.getByRole("main"))
  await eventually(() => main.getByRole("region", { name: "원장 대사" }))
  return { ...app, main, recon: within(main.getByRole("region", { name: "원장 대사" })) }
}

const balanceCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url]) => String(url).startsWith(BALANCE))

describe("원장 대사 영역 — 조회 전(v3 §5-5·§5-6, DEC-04)", () => {
  it("조회 전 안내 문구와 고정 안내, «지금 대사» 버튼만 있고 KIS 잔고를 부르지 않는다", async () => {
    const { recon, fetchMock } = await openReconciliation()

    expect(recon.getByText("지금 대사를 누르면 KIS 잔고와 비교합니다")).toBeTruthy()
    expect(recon.getByText(NOTICE)).toBeTruthy()
    expect(recon.getAllByRole("button").map((button) => button.textContent)).toEqual(["지금 대사"])
    expect(balanceCalls(fetchMock)).toHaveLength(0)
  })

  it("LOCAL 계좌에는 원장 대사 영역이 없다", async () => {
    const app = await renderApp({
      path: "/accounts",
      responses: {
        "/api/v1/accounts/1": ACCOUNT_LOCAL,
        "/api/v1/accounts/1/positions": "[]",
        "/api/accounts/1/daily-balances": "[]",
      },
    })
    const main = within(app.view.getByRole("main"))

    await eventually(() => main.getByRole("region", { name: "포지션" }))

    expect(main.queryByRole("region", { name: "원장 대사" })).toBeNull()
    expect(main.queryByText("지금 대사")).toBeNull()
  })

  it("자동 폴링·화면 새로고침으로는 KIS 잔고를 부르지 않는다(RISK-08)", async () => {
    const { view, main, fetchMock } = await openReconciliation()
    await eventually(() => main.getByRole("region", { name: "포지션" }))

    await click(view.getByRole("button", { name: "데이터 새로고침" }))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(balanceCalls(fetchMock)).toHaveLength(0)
  })
})

describe("원장 대사 영역 — 결과 표시", () => {
  it("«지금 대사» 는 GET 한 번이고 응답의 불일치 3구분을 그대로 표로 보인다", async () => {
    const { recon, fetchMock } = await openReconciliation()

    await click(recon.getByRole("button", { name: "지금 대사" }))

    await eventually(() => recon.getByRole("table"))
    expect(recon.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "구분",
      "종목",
      "로컬 수량",
      "브로커 수량",
    ])
    const rows = recon.getAllByRole("row").slice(1)
    expect(rows.map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent))).toEqual([
      ["로컬에만", "005930", "10", "-"],
      ["브로커에만", "000660", "-", "5"],
      ["수량 다름", "035420", "3", "12.5000"],
    ])
    expect(balanceCalls(fetchMock)).toHaveLength(1)
    expect(String(balanceCalls(fetchMock)[0][0])).toBe(`${BALANCE}?accountId=2&mode=PAPER`)
  })

  it("결과 배지는 «불일치 N건», 조회 시각은 응답 기준 시각이다", async () => {
    const { recon } = await openReconciliation()

    await click(recon.getByRole("button", { name: "지금 대사" }))

    await eventually(() => recon.getByText("불일치 3건"))
    const asOf = new Date("2026-11-15T01:05:06+09:00")
    const pad = (value: number) => String(value).padStart(2, "0")
    const expected = `${asOf.getFullYear()}-${pad(asOf.getMonth() + 1)}-${pad(asOf.getDate())} ${pad(asOf.getHours())}:${pad(asOf.getMinutes())}:${pad(asOf.getSeconds())}`
    expect(recon.getByText(`조회 시각 ${expected}`)).toBeTruthy()
  })

  it("불일치가 없으면 «일치» 배지만 보이고 표는 없다", async () => {
    const { recon } = await openReconciliation(kisRoutes({ [BALANCE]: kisBalanceBody() }))

    await click(recon.getByRole("button", { name: "지금 대사" }))

    await eventually(() => recon.getByText("일치"))
    expect(recon.queryByRole("table")).toBeNull()
  })

  it("고치기·«확인함»·차이·처리 상태는 없다(RULE-12, §11 API 대기)", async () => {
    const { recon } = await openReconciliation()
    await click(recon.getByRole("button", { name: "지금 대사" }))
    await eventually(() => recon.getByRole("table"))

    expect(recon.getAllByRole("button").map((button) => button.textContent)).toEqual(["지금 대사"])
    for (const text of [/확인함/, /수정/, /동기화/, /차이/, /처리 상태/, /미처리/]) {
      expect(recon.queryByText(text), String(text)).toBeNull()
    }
    expect(recon.getByText(NOTICE)).toBeTruthy()
  })

  it("실행 중에는 버튼이 비활성이고 눌러도 요청이 늘지 않는다", async () => {
    const pending = deferredResponse()
    const { recon, fetchMock } = await openReconciliation(
      kisRoutes({ [BALANCE]: () => pending.promise })
    )

    await click(recon.getByRole("button", { name: "지금 대사" }))
    const running = recon.getByRole("button", { name: "대사 중…" }) as HTMLButtonElement
    await click(running)

    expect(running.disabled).toBe(true)
    expect(balanceCalls(fetchMock)).toHaveLength(1)

    pending.resolve(jsonResponse(kisBalanceBody()))
    await eventually(() => recon.getByText("일치"))
    expect((recon.getByRole("button", { name: "지금 대사" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it("조회가 실패하면 «실패» 와 오류 문구, «다시 시도» 를 보이고 누르면 다시 조회한다", async () => {
    let calls = 0
    const { recon } = await openReconciliation(
      kisRoutes({
        [BALANCE]: () => {
          calls += 1
          return calls === 1
            ? jsonResponse('{"status":502,"code":"KIS","message":"원문 오류"}', 502)
            : jsonResponse(kisBalanceBody())
        },
      })
    )
    await click(recon.getByRole("button", { name: "지금 대사" }))
    await eventually(() => recon.getByRole("alert"))
    expect(recon.getByText("실패")).toBeTruthy()

    await click(recon.getByRole("button", { name: "다시 시도" }))

    await eventually(() => recon.getByText("일치"))
    expect(calls).toBe(2)
  })

  it("GET 외 요청은 어떤 단계에서도 보내지 않는다(RULE-12)", async () => {
    const { recon, fetchMock } = await openReconciliation()
    await click(recon.getByRole("button", { name: "지금 대사" }))
    await eventually(() => recon.getByRole("table"))

    const methods = fetchMock.mock.calls.map(([, init]) => init?.method ?? "GET")
    expect(methods.every((method) => method === "GET")).toBe(true)
  })
})

describe("원장 대사 영역 — 대사 중 체결(EDGE-08)", () => {
  const emitExecution = () =>
    act(async () => {
      FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA)
    })

  it("조회 중 체결이 오면 결과에 «대사 중 체결 발생, 다시 대사 필요» 를 보이고 값은 고치지 않는다", async () => {
    const pending = deferredResponse()
    const { recon } = await openReconciliation(kisRoutes({ [BALANCE]: () => pending.promise }))
    await click(recon.getByRole("button", { name: "지금 대사" }))

    await emitExecution()
    pending.resolve(jsonResponse(kisBalanceBody({ missingInKis: ["005930"] })))

    await eventually(() => recon.getByText("대사 중 체결 발생, 다시 대사 필요"))
    expect(within(recon.getByRole("table")).getByText("005930")).toBeTruthy()
  })

  it("대사 전에 온 체결은 표시하지 않고, 다시 대사하면 표시가 사라진다", async () => {
    const { recon } = await openReconciliation()
    await emitExecution()
    await click(recon.getByRole("button", { name: "지금 대사" }))
    await eventually(() => recon.getByRole("table"))
    expect(recon.queryByText("대사 중 체결 발생, 다시 대사 필요")).toBeNull()

    await emitExecution()
    expect(recon.getByText("대사 중 체결 발생, 다시 대사 필요")).toBeTruthy()

    await click(recon.getByRole("button", { name: "지금 대사" }))
    await eventually(() => recon.getByRole("table"))
    expect(recon.queryByText("대사 중 체결 발생, 다시 대사 필요")).toBeNull()
  })
})

// devkit:test-change step-4 재리뷰 — 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘겨(단독 통과) 이 describe 의 제한 시간만 15초로, 단언은 그대로
describe("접근성(axe-core, 색 대비 제외)", { timeout: 15_000 }, () => {
  it("대사 결과 표까지 그려진 계좌·포지션 화면에 위반이 없다", async () => {
    const { recon } = await openReconciliation()
    await click(recon.getByRole("button", { name: "지금 대사" }))
    await eventually(() => recon.getByRole("table"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
