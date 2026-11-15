import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  ACCOUNT_UPBIT_LIVE,
  accountListBody,
  dailyBalance,
  listBody,
  position,
} from "@/test/fixtures/backend-responses"
import { chooseOption, click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

const accountRoutes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts/1": ACCOUNT_LOCAL,
  "/api/v1/accounts/1/positions": listBody(position()),
  "/api/accounts/1/daily-balances": listBody(dailyBalance()),
  "/api/v1/accounts/2": ACCOUNT_KIS_PAPER,
  "/api/v1/accounts/2/positions": "[]",
  "/api/accounts/2/daily-balances": "[]",
  "/api/kis/account/balance": "{}",
  ...overrides,
})

async function openCards(responses: Responses = accountRoutes()) {
  const app = await renderApp({ path: "/accounts", responses })
  const main = within(app.view.getByRole("main"))
  await eventually(() => main.getByRole("region", { name: "계좌 카드" }))
  return { ...app, main, cards: within(main.getByRole("region", { name: "계좌 카드" })) }
}

const cardOf = (cards: ReturnType<typeof within>, name: string) => within(cards.getByRole("article", { name }))

describe("계좌 카드(v3 §5-1, v2 §3-1·§3-2, AS-06)", () => {
  it("계좌당 한 장씩 모든 계좌(실전 포함)를 보인다", async () => {
    const { cards } = await openCards()

    await eventually(() => cards.getByRole("article", { name: "로컬 주식" }))

    expect(cards.getAllByRole("article")).toHaveLength(3)
    for (const name of ["로컬 주식", "KIS 모의", "KIS 실계좌"]) {
      expect(cards.getByRole("article", { name }), name).toBeTruthy()
    }
  })

  it("카드에는 모드 배지·계좌 유형 배지·활성 여부·예수금·가용 예수금(서버 값)과 모드 설명이 있다", async () => {
    const { cards } = await openCards()
    await eventually(() => cards.getByRole("article", { name: "로컬 주식" }))

    const local = cardOf(cards, "로컬 주식")
    expect(local.getByText("LOCAL", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(local.getByText("주식", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(local.getByText("활성", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(local.getByText("로컬 체결 엔진")).toBeTruthy()
    expect(within(local.getByRole("group", { name: "예수금" })).getByText("1,000,000원")).toBeTruthy()
    expect(within(local.getByRole("group", { name: "가용 예수금" })).getByText("900,000.5원")).toBeTruthy()
    const paper = cardOf(cards, "KIS 모의")
    expect(paper.getByText("KIS 모의", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(paper.getByText("한국투자증권 모의투자 연동")).toBeTruthy()
  })

  it("실전 계좌 카드에는 «지원 안 함» 배지가 붙고 지원하는 계좌에는 없다(AS-06)", async () => {
    const { cards } = await openCards()
    await eventually(() => cards.getByRole("article", { name: "KIS 실계좌" }))

    expect(cardOf(cards, "KIS 실계좌").getByText("지원 안 함", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(cardOf(cards, "로컬 주식").queryByText("지원 안 함")).toBeNull()
    expect(cardOf(cards, "KIS 모의").queryByText("지원 안 함")).toBeNull()
  })

  it("업비트 실전 계좌의 유형 배지는 서버 유형 값(CRYPTO)에 맞는 이름이다", async () => {
    const crypto = ACCOUNT_UPBIT_LIVE.replace('"STOCK"', '"CRYPTO"')
    const { cards } = await openCards(
      accountRoutes({ "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL, crypto) })
    )
    await eventually(() => cards.getByRole("article", { name: "업비트 실계좌" }))

    expect(cardOf(cards, "업비트 실계좌").getByText("암호화폐", { selector: "[data-slot='badge']" })).toBeTruthy()
  })

  it("선택 계좌의 카드만 강조(aria-current)하고 상단 계좌 선택을 바꾸면 따라 바뀐다", async () => {
    const app = await openCards()
    await eventually(() => app.cards.getByRole("article", { name: "로컬 주식" }))
    expect(app.cards.getByRole("article", { name: "로컬 주식" }).getAttribute("aria-current")).toBe("true")
    expect(app.cards.getByRole("article", { name: "KIS 모의" }).getAttribute("aria-current")).toBeNull()

    await chooseOption(
      within(app.view.getByRole("banner")).getByRole("combobox", { name: "계좌" }) as HTMLSelectElement,
      "2"
    )

    await eventually(() => {
      const cards = within(app.main.getByRole("region", { name: "계좌 카드" }))
      expect(cards.getByRole("article", { name: "KIS 모의" }).getAttribute("aria-current")).toBe("true")
      expect(cards.getByRole("article", { name: "로컬 주식" }).getAttribute("aria-current")).toBeNull()
    })
  })

  it("비활성 계좌는 «비활성» 배지를 보인다", async () => {
    const inactive = ACCOUNT_LOCAL.replace('"isActive":true', '"isActive":false')
    const { cards } = await openCards(accountRoutes({ "/api/v1/accounts": accountListBody(ACCOUNT_KIS_PAPER, inactive) }))

    await eventually(() => cards.getByRole("article", { name: "로컬 주식" }))

    expect(cardOf(cards, "로컬 주식").getByText("비활성", { selector: "[data-slot='badge']" })).toBeTruthy()
  })

  it("계좌번호는 가운데를 가려서 보인다(AS-01), 없으면 «-»", async () => {
    const numbered = ACCOUNT_KIS_PAPER.replace('"externalAccountId":null', '"externalAccountId":"12345678-01"')
    const { cards } = await openCards(accountRoutes({ "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL, numbered) }))
    await eventually(() => cards.getByRole("article", { name: "KIS 모의" }))

    expect(cardOf(cards, "KIS 모의").queryByText("12345678-01")).toBeNull()
    expect(within(cardOf(cards, "KIS 모의").getByRole("group", { name: "계좌번호" })).getByText("12****78-01")).toBeTruthy()
    expect(within(cardOf(cards, "로컬 주식").getByRole("group", { name: "계좌번호" })).getByText("-")).toBeTruthy()
  })

  it("목록 요청이 실패하면 오류와 «다시 시도» 를 보이고 누르면 다시 요청한다", async () => {
    let calls = 0
    const app = await renderApp({
      path: "/accounts",
      responses: accountRoutes({
        "/api/v1/accounts": () => {
          calls += 1
          return calls === 2
            ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
            : jsonResponse(accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_LIVE))
        },
      }),
    })
    const main = within(app.view.getByRole("main"))
    await eventually(() => within(main.getByRole("region", { name: "계좌 카드" })).getByRole("alert"))
    const cards = within(main.getByRole("region", { name: "계좌 카드" }))

    await click(cards.getByRole("button", { name: "다시 시도" }))

    await eventually(() => cards.getByRole("article", { name: "로컬 주식" }))
    expect(calls).toBeGreaterThanOrEqual(3)
  })

  it("접근성: 위반이 없다(색 대비 제외)", async () => {
    const { cards } = await openCards()
    await eventually(() => cards.getByRole("article", { name: "로컬 주식" }))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
