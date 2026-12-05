import { within } from "@testing-library/dom"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER_NUMBERED,
  accountListBody,
  EXECUTION_EVENT_DATA,
  kisBalanceBody,
  listBody,
  wsHealthModes,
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

// 브로커 연결 계좌 행과 계좌·포지션 대사 E 는 같은 Query 키(kis-balance)의 결과를 봄,
// «조회 뒤 체결이 있었음» 안내(EDGE-08)의 기준점이 화면 상태가 아니라 조회 결과와 같은 자리에 있어야 두 화면 어디서 조회해도 안내가 뜸(label:stale-indicator)
type Responses = Record<string, RouteHandler | string>

const BALANCE = "/api/kis/account/balance"
const RECON_NOTICE = "대사 중 체결 발생, 다시 대사 필요"
const BROKER_NOTICE = "조회 뒤 체결 발생, 다시 조회 필요"

const routes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts": accountListBody(ACCOUNT_KIS_PAPER_NUMBERED),
  "/api/v1/accounts/2": ACCOUNT_KIS_PAPER_NUMBERED,
  "/api/v1/accounts/2/positions": listBody(),
  "/api/accounts/2/daily-balances": "[]",
  "/api/kis/ws/health": wsHealthModes({ mode: "paper", status: "CONNECTED" }),
  [BALANCE]: kisBalanceBody({ missingInKis: ["005930"] }),
  ...overrides,
})

const emitExecution = () =>
  act(async () => {
    FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA)
  })

async function open(path: "/broker" | "/accounts", responses: Responses = routes()) {
  const app = await renderApp({ path, responses, storage: { selectedAccountId: "2" } })
  const main = () => within(app.view.getByRole("main"))
  return { ...app, main }
}

type App = Awaited<ReturnType<typeof open>>

async function findRegion(app: App, name: string) {
  await eventually(() => app.main().getByRole("region", { name }))
  return within(app.main().getByRole("region", { name }))
}

async function lookupOnBroker(app: App) {
  const accounts = await findRegion(app, "연결 계좌")
  await eventually(() => accounts.getByRole("table"))
  await click(accounts.getByRole("button", { name: "KIS 모의 조회" }))
  await eventually(() => accounts.getByText("500,000원"))
  return accounts
}

async function lookupOnAccounts(app: App) {
  const recon = await findRegion(app, "원장 대사")
  await click(recon.getByRole("button", { name: "지금 대사" }))
  await eventually(() => recon.getByRole("table"))
  return recon
}

const goTo = async (app: App, name: RegExp) => {
  await click(within(app.view.getByRole("navigation", { name: "주 메뉴" })).getByRole("link", { name }))
}

describe("조회 뒤 체결 안내의 기준점은 조회 결과와 함께 간다(EDGE-08)", () => {
  it("브로커에서 조회한 뒤 체결이 들어오고 «계좌·포지션에서 보기» 로 가면 대사 E 가 안내를 보인다", async () => {
    const app = await open("/broker")
    const accounts = await lookupOnBroker(app)
    await emitExecution()

    await click(accounts.getByRole("link", { name: "KIS 모의 계좌·포지션에서 보기" }))

    const recon = await findRegion(app, "원장 대사")
    await eventually(() => recon.getByText(RECON_NOTICE))
  })

  it("브로커에서 조회한 뒤 이동 전에 체결이 없었다면 대사 E 는 안내를 보이지 않는다", async () => {
    const app = await open("/broker")
    const accounts = await lookupOnBroker(app)

    await click(accounts.getByRole("link", { name: "KIS 모의 계좌·포지션에서 보기" }))

    const recon = await findRegion(app, "원장 대사")
    await eventually(() => recon.getByRole("table"))
    expect(recon.queryByText(RECON_NOTICE)).toBeNull()
  })

  it("브로커 행 자체도 조회 뒤 체결이 오면 «조회 뒤 체결 발생, 다시 조회 필요» 를 보이고 값은 고치지 않는다", async () => {
    const app = await open("/broker")
    const accounts = await lookupOnBroker(app)
    expect(accounts.queryByText(BROKER_NOTICE)).toBeNull()

    await emitExecution()

    expect(accounts.getByText(BROKER_NOTICE)).toBeTruthy()
    expect(accounts.getByText("500,000원")).toBeTruthy()
  })

  it("브로커 행의 안내는 «다시 조회» 하면 사라진다", async () => {
    const app = await open("/broker")
    const accounts = await lookupOnBroker(app)
    await emitExecution()

    await click(accounts.getByRole("button", { name: "KIS 모의 다시 조회" }))

    await eventually(() => expect(accounts.queryByText(BROKER_NOTICE)).toBeNull())
  })

  it("조회 전에 온 체결은 브로커 행에 안내를 만들지 않는다", async () => {
    const app = await open("/broker")
    await emitExecution()

    const accounts = await lookupOnBroker(app)

    expect(accounts.queryByText(BROKER_NOTICE)).toBeNull()
  })

  it("반대 방향: 대사 E 에서 조회한 뒤 체결이 들어오고 브로커 화면으로 가면 브로커 행이 안내를 보인다", async () => {
    const app = await open("/accounts")
    await lookupOnAccounts(app)
    await emitExecution()

    await goTo(app, /브로커 연동/)

    const accounts = await findRegion(app, "연결 계좌")
    await eventually(() => accounts.getByText(BROKER_NOTICE))
  })

  it("조회 중에 체결이 오면(결과가 늦게 도착해도) 기준점은 조회를 시작할 때의 체결 수다", async () => {
    const pending = deferredResponse()
    const app = await open("/broker", routes({ [BALANCE]: () => pending.promise }))
    const region = await findRegion(app, "연결 계좌")
    await eventually(() => region.getByRole("table"))
    await click(region.getByRole("button", { name: "KIS 모의 조회" }))

    await emitExecution()
    pending.resolve(jsonResponse(kisBalanceBody()))

    await eventually(() => region.getByText(BROKER_NOTICE))
  })
})
