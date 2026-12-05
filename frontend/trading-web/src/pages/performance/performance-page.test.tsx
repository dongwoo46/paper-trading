import { fireEvent, within } from "@testing-library/dom"
import axe from "axe-core"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  apiErrorBody,
  dailyBalance,
  listBody,
  position,
  taxSummaryItem,
} from "@/test/fixtures/backend-responses"
import { chooseOption, click, eventually } from "@/test/interact"
import { postCalls, postedBodies } from "@/test/order-screen"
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

// devkit:test-change step-5 리뷰 P04·P11·P12·P14·P15 계산 시각을 KST 글자로, 오늘 구간을 가짜 시계로 증명, 로딩 단언 추가, 50ms 고정 대기를 요청 소진 대기로 교체(모두 강화)
/** 현재 시각만 가짜로 고정(타이머는 그대로라 대기 도우미가 흐름), 시험 시간대는 Asia/Seoul 고정 */
const freezeNow = (iso: string) => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(iso))
}

const THIS_YEAR = new Date().getFullYear()
const LAST_YEAR = THIS_YEAR - 1
const DAILY_BALANCES = "/api/accounts/1/daily-balances"
const taxRoute = (year: number) => `/api/accounts/1/tax-summaries/${year}`

const portfolioRoutes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts/1": ACCOUNT_LOCAL,
  "/api/v1/accounts/1/positions": listBody(position(), position({ ticker: '"000660"' })),
  [DAILY_BALANCES]: listBody(
    dailyBalance({ businessDate: '"2026-11-13"', totalAssetValue: "1500000", cashBalance: "800000" }),
    dailyBalance()
  ),
  ...overrides,
})

async function openPerformance(responses: Responses = portfolioRoutes(), storage = {}) {
  const app = await renderApp({ path: "/performance", responses, storage })
  const main = within(app.view.getByRole("main"))
  return { ...app, main }
}

const region = (main: Scope, name: string) => within(main.getByRole("region", { name }))

async function findRegion(main: Scope, name: string) {
  await eventually(() => main.getByRole("region", { name }))
  return region(main, name)
}

const getsOf = (fetchMock: ReturnType<typeof vi.fn>, route: string) =>
  fetchMock.mock.calls.filter(
    ([url, init]) => String(url).split("?")[0] === route && (init?.method ?? "GET") === "GET"
  )

describe("탭(v3 §9)", () => {
  it("«포트폴리오»·«세금 요약» 탭 두 개이고 포트폴리오가 먼저 선택돼 있다", async () => {
    const { main } = await openPerformance()

    await eventually(() => main.getByRole("tab", { name: "포트폴리오" }))
    expect(main.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["포트폴리오", "세금 요약"])
    expect(main.getByRole("tab", { name: "포트폴리오" }).getAttribute("aria-selected")).toBe("true")
    expect(main.getByRole("heading", { level: 1, name: "포트폴리오·성과" })).toBeTruthy()
  })
})

describe("포트폴리오 요약 영역(v3 §9-1 A, DEC-06)", () => {
  it("총자산·현금을 일별 잔고 기준일 최댓값 행에서 «YYYY-MM-DD 기준» 과 함께, 포지션 수를 포지션 개수로 보인다", async () => {
    const { main } = await openPerformance()

    const summary = await findRegion(main, "포트폴리오 요약")
    await eventually(() => summary.getByText("2026-11-14 기준"))
    expect(within(summary.getByRole("group", { name: "총자산" })).getByText("1,610,000.5원")).toBeTruthy()
    expect(within(summary.getByRole("group", { name: "현금" })).getByText("900,000.5원")).toBeTruthy()
    expect(within(summary.getByRole("group", { name: "포지션 수" })).getByText("2")).toBeTruthy()
  })

  it("총 손익·투자금액과 기간 수익률·섹터 비중·기여도·위험 지표는 렌더되지 않는다(2026-11-15 결정, §11)", async () => {
    const { main } = await openPerformance()
    const summary = await findRegion(main, "포트폴리오 요약")
    await eventually(() => summary.getByText("2026-11-14 기준"))

    expect(main.queryByText(/총 손익|투자금액|기간 수익률|섹터|기여도|위험 지표|MDD|VaR/)).toBeNull()
    expect(summary.queryByRole("group", { name: /손익|투자금액/ })).toBeNull()
  })

  it("일별 잔고가 없으면 총자산·현금은 «-» 와 빈 상태 문구이고 «기준» 은 없다, 포지션 수는 그대로 보인다", async () => {
    const { main } = await openPerformance(portfolioRoutes({ [DAILY_BALANCES]: "[]" }))

    const summary = await findRegion(main, "포트폴리오 요약")
    await eventually(() => summary.getByText("일별 잔고가 없어 표시할 수 없습니다"))
    expect(within(summary.getByRole("group", { name: "총자산" })).getByText("-")).toBeTruthy()
    expect(within(summary.getByRole("group", { name: "현금" })).getByText("-")).toBeTruthy()
    expect(summary.queryByText(/기준$/)).toBeNull()
    expect(within(summary.getByRole("group", { name: "포지션 수" })).getByText("2")).toBeTruthy()
  })

  it("포지션이 없으면 포지션 수 0", async () => {
    const { main } = await openPerformance(portfolioRoutes({ "/api/v1/accounts/1/positions": "[]" }))

    const summary = await findRegion(main, "포트폴리오 요약")
    await eventually(() => within(summary.getByRole("group", { name: "포지션 수" })).getByText("0"))
  })

  it("불러오는 동안은 제목과 로딩 표시만 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openPerformance(portfolioRoutes({ [DAILY_BALANCES]: () => pending.promise }))

    const summary = await findRegion(main, "포트폴리오 요약")

    expect(summary.getByRole("status")).toBeTruthy()
    expect(summary.queryByRole("group", { name: "총자산" })).toBeNull()
  })

  it("요청이 실패하면 «다시 시도» 가 뜨고 누르면 다시 요청해 값이 나온다", async () => {
    let calls = 0
    const { main } = await openPerformance(
      portfolioRoutes({
        [DAILY_BALANCES]: () => {
          calls += 1
          return calls === 1 ? jsonResponse("{}", 500) : jsonResponse(listBody(dailyBalance()))
        },
      })
    )
    const summary = await findRegion(main, "포트폴리오 요약")
    await eventually(() => summary.getByRole("alert"))

    await click(summary.getByRole("button", { name: "다시 시도" }))

    await eventually(() => summary.getByText("2026-11-14 기준"))
  })
})

describe("자산 추이 영역(v3 §9-1 B, DEC-03)", () => {
  it("일별 잔고를 기준일 오름차순 곡선으로 그리고 축 라벨은 서버 원문이다", async () => {
    const { main } = await openPerformance()

    const chart = await findRegion(main, "자산 추이")
    await eventually(() => chart.getByRole("img", { name: /자산 추이 그래프/ }))
    expect(chart.getByRole("img").getAttribute("aria-label")).toContain("2026-11-13부터 2026-11-14까지")
    const yTicks = [...chart.getByRole("img").querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")]
    expect(yTicks.map((tick) => tick.textContent)).toEqual(["1,500,000", "1,610,000.5"])
  })

  it("KOSPI 비교선은 없고 «벤치마크 데이터 없음» 부분 경고 줄을 보인다", async () => {
    const { main } = await openPerformance()

    const chart = await findRegion(main, "자산 추이")
    await eventually(() => chart.getByText("벤치마크(KOSPI) 데이터가 없어 포트폴리오 선만 표시합니다"))
    expect(chart.queryByText(/범례/)).toBeNull()
    expect(chart.getAllByText(/KOSPI/)).toHaveLength(1)
  })

  it("일별 잔고가 없으면 차트 빈 상태 문구(DEC-06)", async () => {
    const { main } = await openPerformance(portfolioRoutes({ [DAILY_BALANCES]: "[]" }))

    const chart = await findRegion(main, "자산 추이")

    await eventually(() => chart.getByText("일별 잔고가 없어 표시할 수 없습니다"))
    expect(chart.queryByRole("img")).toBeNull()
  })

  it("받아 오는 동안은 로딩 표시만 보이고 빈 상태 문구·그래프·오류는 없다", async () => {
    const pending = deferredResponse()
    const { main } = await openPerformance(portfolioRoutes({ [DAILY_BALANCES]: () => pending.promise }))

    const chart = await findRegion(main, "자산 추이")

    expect(chart.getByRole("status")).toBeTruthy()
    expect(chart.queryByText("일별 잔고가 없어 표시할 수 없습니다")).toBeNull()
    expect(chart.queryByRole("img")).toBeNull()
    expect(chart.queryByRole("alert")).toBeNull()
  })

  it("에러면 «다시 시도» 를 영역 본문 자리에 보이고 누르면 그래프가 나온다", async () => {
    let calls = 0
    const { main } = await openPerformance(
      portfolioRoutes({
        [DAILY_BALANCES]: () => {
          calls += 1
          return calls === 1 ? jsonResponse("{}", 500) : jsonResponse(listBody(dailyBalance()))
        },
      })
    )
    const chart = await findRegion(main, "자산 추이")
    await eventually(() => chart.getByRole("alert"))

    await click(chart.getByRole("button", { name: "다시 시도" }))

    await eventually(() => chart.getByRole("img", { name: /자산 추이 그래프/ }))
  })

  it("요약 영역과 차트 영역이 일별 잔고를 한 번만 요청한다(같은 키 공유)", async () => {
    const { main, fetchMock } = await openPerformance()
    const chart = await findRegion(main, "자산 추이")
    await eventually(() => chart.getByRole("img"))

    expect(getsOf(fetchMock, DAILY_BALANCES)).toHaveLength(1)
  })

  it("조회 구간은 오늘(현지 날짜)까지 1년이고 오늘을 넘기지 않는다(step-4 와 같은 구간)", async () => {
    // KST 2026-11-15 00:30 = UTC 11-14 15:30, UTC 날짜를 쓰면 하루 모자라고 내일 날짜를 쓰면 오늘을 넘김
    freezeNow("2026-11-14T15:30:00.000Z")
    const { main, fetchMock } = await openPerformance()
    await findRegion(main, "자산 추이")
    await eventually(() => expect(getsOf(fetchMock, DAILY_BALANCES)).toHaveLength(1))

    const params = new URL(String(getsOf(fetchMock, DAILY_BALANCES)[0][0]), "http://host").searchParams
    expect(Object.fromEntries(params)).toEqual({ fromDate: "2025-11-15", toDate: "2026-11-15" })
  })
})

describe("EDGE-03·접근성(포트폴리오 탭)", () => {
  it("계좌를 바꾸는 중 옛 계좌의 늦은 일별 잔고가 새 계좌 화면을 덮지 않는다", async () => {
    const oldAccount = deferredResponse()
    const { view, main, queryClient } = await openPerformance(
      portfolioRoutes({
        [DAILY_BALANCES]: () => oldAccount.promise,
        "/api/v1/accounts/2": ACCOUNT_KIS_PAPER,
        "/api/v1/accounts/2/positions": "[]",
        "/api/accounts/2/daily-balances": listBody(dailyBalance({ businessDate: '"2026-10-01"' })),
      })
    )
    const header = within(view.getByRole("banner"))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))

    await chooseOption(header.getByRole("combobox", { name: "계좌" }), "2")
    await eventually(() => main.getByText("2026-10-01 기준"))
    oldAccount.resolve(jsonResponse(listBody(dailyBalance({ businessDate: '"2026-11-14"' }))))
    // 옛 응답이 처리돼 진행 중인 요청이 없어질 때까지 기다린 뒤 판정(고정 시간 대기 아님)
    await eventually(() => expect(queryClient.isFetching()).toBe(0))

    expect(main.queryByText("2026-11-14 기준")).toBeNull()
    expect(main.getByText("2026-10-01 기준")).toBeTruthy()
  })

  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("위반이 없다(axe-core, 색 대비 제외)", { timeout: 15_000 }, async () => {
    const { main } = await openPerformance()
    await eventually(() => region(main, "자산 추이").getByRole("img"))
    await eventually(() => region(main, "포트폴리오 요약").getByText("2026-11-14 기준"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})

async function openTaxTab(responses: Responses = taxRoutes(), storage = {}) {
  const app = await openPerformance(responses, storage)
  await eventually(() => app.main.getByRole("tab", { name: "세금 요약" }))
  await click(app.main.getByRole("tab", { name: "세금 요약" }))
  return app
}

/** 세금 탭이 부르는 경로: 올해·작년 요약(작년은 값이 달라 연도 전환을 구분) */
const taxRoutes = (overrides: Responses = {}): Responses =>
  portfolioRoutes({
    [taxRoute(THIS_YEAR)]: taxSummaryItem({ taxYear: String(THIS_YEAR) }),
    [taxRoute(LAST_YEAR)]: taxSummaryItem({
      taxYear: String(LAST_YEAR),
      totalRealizedPnl: "-500.5",
      status: '"FINAL"',
    }),
    ...overrides,
  })

const taxRegion = async (main: Scope) => findRegion(main, "세금 요약")

describe("세금 요약 탭(v3 §9-2)", () => {
  it("연도 선택은 올해부터 거꾸로 6년이고 올해가 처음 선택돼 있다", async () => {
    const { main } = await openTaxTab()

    const tax = await taxRegion(main)
    const select = tax.getByLabelText("연도") as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(
      Array.from({ length: 6 }, (_, index) => String(THIS_YEAR - index))
    )
    expect(select.value).toBe(String(THIS_YEAR))
  })

  it("요약 표 열 머리가 서버 필드 5개와 같고 값을 서버 원문 그대로 보인다(부호·tone, 1E-8 평문)", async () => {
    const { main } = await openTaxTab()

    const tax = await taxRegion(main)
    await eventually(() => tax.getByRole("table"))
    expect(tax.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "실현 손익 합계",
      "과세 대상 손익",
      "예상 세액",
      "상태",
      "계산 시각",
    ])
    const cells = within(tax.getAllByRole("row")[1]).getAllByRole("cell")
    expect(cells.map((cell) => cell.textContent)).toEqual([
      "+1,234,567.8900원",
      "1,200,000원",
      "0.00000001원",
      "초안",
      "2026-01-02 12:04:05", // 서버 03:04:05Z 의 KST(시험 시간대 고정)
    ])
    expect(within(cells[0]).getByText("+1,234,567.8900원").className).toContain("text-tone-rise")
  })

  it("선택한 연도의 요약 한 건만 요청한다(경로 /api/accounts/{id}/tax-summaries/{year})", async () => {
    const { main, fetchMock } = await openTaxTab()
    const tax = await taxRegion(main)
    await eventually(() => tax.getByRole("table"))

    expect(getsOf(fetchMock, taxRoute(THIS_YEAR))).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/tax-summaries"))).toHaveLength(1)
  })

  it("연도를 바꾸면 그 연도 요약을 요청해 보인다(확정 상태·음수 손익 tone)", async () => {
    const { main } = await openTaxTab()
    const tax = await taxRegion(main)
    await eventually(() => tax.getByRole("table"))

    await chooseOption(tax.getByLabelText("연도") as HTMLSelectElement, String(LAST_YEAR))

    await eventually(() => tax.getByText("-500.5원"))
    expect(tax.getByText("확정")).toBeTruthy()
    expect(tax.getByText("-500.5원").className).toContain("text-tone-fall")
  })

  it("연도를 바꾸는 중 옛 연도의 늦은 응답이 새 연도 화면을 덮지 않는다(EDGE-03 같은 꼴)", async () => {
    const oldYear = deferredResponse()
    const { main, queryClient } = await openTaxTab(
      taxRoutes({ [taxRoute(THIS_YEAR)]: () => oldYear.promise })
    )
    const tax = await taxRegion(main)

    await chooseOption(tax.getByLabelText("연도") as HTMLSelectElement, String(LAST_YEAR))
    await eventually(() => tax.getByText("-500.5원"))
    oldYear.resolve(jsonResponse(taxSummaryItem({ totalRealizedPnl: "999999", taxYear: String(THIS_YEAR) })))
    // 옛 응답이 처리돼 진행 중인 요청이 없어질 때까지 기다린 뒤 판정(고정 시간 대기 아님)
    await eventually(() => expect(queryClient.isFetching()).toBe(0))

    expect(tax.queryByText("+999,999원")).toBeNull()
    expect(tax.getByText("-500.5원")).toBeTruthy()
  })

  it("계산된 요약이 없으면(404 TAX_SUMMARY_NOT_FOUND) 빈 상태 문구이고 재계산은 할 수 있다", async () => {
    const { main } = await openTaxTab(
      taxRoutes({ [taxRoute(THIS_YEAR)]: () => jsonResponse(apiErrorBody(404, "TAX_SUMMARY_NOT_FOUND"), 404) })
    )

    const tax = await taxRegion(main)

    await eventually(() => tax.getByText("아직 계산된 세금 요약이 없습니다"))
    expect(tax.queryByRole("table")).toBeNull()
    expect((tax.getByRole("button", { name: "세금 재계산" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it("불러오는 동안은 로딩 표시만 보이고 표·빈 상태 문구·오류는 없다", async () => {
    const pending = deferredResponse()
    const { main } = await openTaxTab(taxRoutes({ [taxRoute(THIS_YEAR)]: () => pending.promise }))

    const tax = await taxRegion(main)

    expect(tax.getByRole("status")).toBeTruthy()
    expect(tax.queryByRole("table")).toBeNull()
    expect(tax.queryByText("아직 계산된 세금 요약이 없습니다")).toBeNull()
    expect(tax.queryByRole("alert")).toBeNull()
  })

  it("실패하면 «다시 시도» 로 다시 요청해 표가 나온다", async () => {
    let calls = 0
    const { main } = await openTaxTab(
      taxRoutes({
        [taxRoute(THIS_YEAR)]: () => {
          calls += 1
          return calls === 1 ? jsonResponse("{}", 500) : jsonResponse(taxSummaryItem())
        },
      })
    )
    const tax = await taxRegion(main)
    await eventually(() => tax.getByRole("alert"))

    await click(tax.getByRole("button", { name: "다시 시도" }))

    await eventually(() => tax.getByRole("table"))
  })

  it("KIS 모의 계좌는 요청 없이 «LOCAL 계좌에서만 제공» 안내만 보인다(서버가 LOCAL 만 지원)", async () => {
    const { main, fetchMock } = await openTaxTab(
      portfolioRoutes({
        "/api/v1/accounts/2": ACCOUNT_KIS_PAPER,
        "/api/v1/accounts/2/positions": "[]",
        "/api/accounts/2/daily-balances": "[]",
      }),
      { selectedAccountId: "2" }
    )

    const tax = await taxRegion(main)

    await eventually(() => tax.getByText("세금 요약은 LOCAL 계좌에서만 제공합니다"))
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/tax-summaries"))).toHaveLength(0)
    expect(tax.queryByRole("button", { name: "세금 재계산" })).toBeNull()
  })

  it("포트폴리오 탭으로 돌아가면 세금 요청은 더 나가지 않는다", async () => {
    const { main, fetchMock } = await openTaxTab()
    const tax = await taxRegion(main)
    await eventually(() => tax.getByRole("table"))

    await click(main.getByRole("tab", { name: "포트폴리오" }))
    await eventually(() => main.getByRole("region", { name: "포트폴리오 요약" }))

    expect(main.queryByRole("region", { name: "세금 요약" })).toBeNull()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/tax-summaries"))).toHaveLength(1)
  })
})

describe("세금 재계산(RULE-07: 확인 단계, 멱등키 대상 아님)", () => {
  const recalcRoute = (year: number) => `${taxRoute(year)}/recalculate`

  async function openRecalc(responses: Responses = {}) {
    const app = await openTaxTab(
      taxRoutes({ [recalcRoute(THIS_YEAR)]: taxSummaryItem(), [recalcRoute(LAST_YEAR)]: taxSummaryItem(), ...responses })
    )
    const tax = await taxRegion(app.main)
    await eventually(() => tax.getByRole("table"))
    return { ...app, tax, dialog: () => within(app.body.getByRole("alertdialog")) }
  }

  it("버튼을 눌러도 확인 대화상자가 뜰 뿐 POST 는 0건이다", async () => {
    const { tax, fetchMock, body } = await openRecalc()

    await click(tax.getByRole("button", { name: "세금 재계산" }))

    await eventually(() => body.getByRole("alertdialog"))
    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it("«닫기» 를 누르면 POST 없이 닫힌다", async () => {
    const { tax, fetchMock, body, dialog } = await openRecalc()
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))

    await click(dialog().getByRole("button", { name: "닫기" }))

    await eventually(() => expect(body.queryByRole("alertdialog")).toBeNull())
    expect(postCalls(fetchMock)).toHaveLength(0)
  })

  it("확인하면 POST 한 건(지난 연도는 force=false)을 보내고 성공하면 그 연도 요약을 다시 받는다", async () => {
    const { main, tax, fetchMock, body, dialog } = await openRecalc()
    await chooseOption(tax.getByLabelText("연도") as HTMLSelectElement, String(LAST_YEAR))
    await eventually(() => tax.getByText("-500.5원"))
    const before = getsOf(fetchMock, taxRoute(LAST_YEAR)).length
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))
    expect(dialog().queryByText(/끝나지 않은 과세연도/)).toBeNull()

    await click(dialog().getByRole("button", { name: "재계산 실행" }))

    await eventually(() => expect(body.queryByRole("alertdialog")).toBeNull())
    expect(postCalls(fetchMock)).toHaveLength(1)
    expect(String(postCalls(fetchMock)[0][0])).toBe(recalcRoute(LAST_YEAR))
    expect(postedBodies(fetchMock)).toEqual([{ force: false }])
    await eventually(() => expect(getsOf(fetchMock, taxRoute(LAST_YEAR)).length).toBeGreaterThan(before))
    expect(main.queryByRole("alert")).toBeNull()
  })

  it("끝나지 않은 과세연도(올해)는 대화상자에 그 사실을 알리고 force=true 로 보낸다", async () => {
    const { tax, fetchMock, body, dialog } = await openRecalc()
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))
    expect(dialog().getByText(/아직 끝나지 않은 과세연도/)).toBeTruthy()

    await click(dialog().getByRole("button", { name: "재계산 실행" }))

    await eventually(() => expect(postCalls(fetchMock)).toHaveLength(1))
    expect(postedBodies(fetchMock)).toEqual([{ force: true }])
  })

  it("확정(FINAL) 요약이 있는 연도는 대화상자가 «확정된 요약이 초안으로 바뀝니다» 를 알린다", async () => {
    const { tax, body, dialog } = await openRecalc()
    await chooseOption(tax.getByLabelText("연도") as HTMLSelectElement, String(LAST_YEAR))
    await eventually(() => tax.getByText("확정"))

    await click(tax.getByRole("button", { name: "세금 재계산" }))

    await eventually(() => body.getByRole("alertdialog"))
    expect(dialog().getByText(/확정된 요약이 초안으로 바뀝니다/)).toBeTruthy()
  })

  it("초안(DRAFT) 요약이거나 요약이 없는 연도에는 그 경고를 보이지 않는다", async () => {
    const { tax, body, dialog } = await openRecalc()
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))

    expect(dialog().queryByText(/확정된 요약이 초안으로 바뀝니다/)).toBeNull()
  })

  it("재계산 중 다른 탭에 갔다 돌아와도 버튼·연도 선택은 잠긴 채이고 고른 연도가 유지되며 POST 는 1건이다(§4 실행 중 비활성)", async () => {
    const pending = deferredResponse()
    const { main, fetchMock, body, dialog, tax } = await openRecalc({
      [recalcRoute(LAST_YEAR)]: () => pending.promise,
    })
    await chooseOption(tax.getByLabelText("연도") as HTMLSelectElement, String(LAST_YEAR))
    await eventually(() => tax.getByText("-500.5원"))
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))
    await click(dialog().getByRole("button", { name: "재계산 실행" }))
    await eventually(() => expect(postCalls(fetchMock)).toHaveLength(1))

    await click(main.getByRole("tab", { name: "포트폴리오" }))
    await eventually(() => main.getByRole("region", { name: "포트폴리오 요약" }))
    await click(main.getByRole("tab", { name: "세금 요약" }))

    const back = await taxRegion(main)
    expect((back.getByLabelText("연도") as HTMLSelectElement).value).toBe(String(LAST_YEAR))
    expect((back.getByLabelText("연도") as HTMLSelectElement).disabled).toBe(true)
    await eventually(() => back.getByRole("button", { name: "재계산 중…" }))
    expect((back.getByRole("button", { name: "재계산 중…" }) as HTMLButtonElement).disabled).toBe(true)
    expect(postCalls(fetchMock)).toHaveLength(1)

    pending.resolve(jsonResponse(taxSummaryItem({ taxYear: String(LAST_YEAR) })))
    await eventually(() => expect((back.getByRole("button", { name: "세금 재계산" }) as HTMLButtonElement).disabled).toBe(false))
    expect((back.getByLabelText("연도") as HTMLSelectElement).disabled).toBe(false)
    expect(postCalls(fetchMock)).toHaveLength(1)
  })

  it("서버 판정(UTC 연도)에 맞춘다: 새해 KST 0시대에 고른 지난해는 서버가 아직 끝나지 않은 해로 보므로 force=true 로 보낸다", async () => {
    // KST 2027-01-01 00:30 = UTC 2026-12-31 15:30, 연도 목록은 현지(2027)부터이고 서버는 2026 을 아직 안 끝난 해로 봄
    freezeNow("2026-12-31T15:30:00.000Z")
    const { tax, fetchMock, body, dialog } = await openRecalc({
      [taxRoute(2027)]: taxSummaryItem({ taxYear: "2027" }),
      [taxRoute(2026)]: taxSummaryItem({ taxYear: "2026" }),
      [recalcRoute(2026)]: taxSummaryItem({ taxYear: "2026" }),
    })
    await chooseOption(tax.getByLabelText("연도") as HTMLSelectElement, "2026")
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))
    expect(dialog().getByText(/아직 끝나지 않은 과세연도/)).toBeTruthy()

    await click(dialog().getByRole("button", { name: "재계산 실행" }))

    await eventually(() => expect(postCalls(fetchMock)).toHaveLength(1))
    expect(String(postCalls(fetchMock)[0][0])).toBe(recalcRoute(2026))
    expect(postedBodies(fetchMock)).toEqual([{ force: true }])
  })

  it("실행 중에는 버튼이 «재계산 중…» 으로 꺼지고 연도 선택도 잠기며, 연타해도 POST 는 1건이다", async () => {
    const pending = deferredResponse()
    const { tax, fetchMock, body, dialog } = await openRecalc({ [recalcRoute(THIS_YEAR)]: () => pending.promise })
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))
    const confirm = dialog().getByRole("button", { name: "재계산 실행" })

    // 같은 tick 의 연타: 한 act 안에서 두 번 눌러 상태 갱신(대화상자 닫힘) 전에 두 번째 클릭이 닿게 함
    await act(async () => {
      fireEvent.click(confirm)
      fireEvent.click(confirm)
    })

    await eventually(() => expect(postCalls(fetchMock)).toHaveLength(1))
    expect((tax.getByLabelText("연도") as HTMLSelectElement).disabled).toBe(true)
    await eventually(() => tax.getByRole("button", { name: "재계산 중…" }))
    expect((tax.getByRole("button", { name: "재계산 중…" }) as HTMLButtonElement).disabled).toBe(true)
    pending.resolve(jsonResponse(taxSummaryItem()))
    await eventually(() => expect((tax.getByLabelText("연도") as HTMLSelectElement).disabled).toBe(false))
    expect(postCalls(fetchMock)).toHaveLength(1)
  })

  it("실패하면(FAILED) 대화상자는 닫히고 오류 줄과 «세금 재계산» 이 남아, «다시 시도» 는 확인 단계를 다시 연다", async () => {
    const { main, tax, fetchMock, body, dialog } = await openRecalc({
      [recalcRoute(THIS_YEAR)]: () => jsonResponse(apiErrorBody(500, "TAX_SUMMARY_COMPUTE_FAILED"), 500),
    })
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))

    await click(dialog().getByRole("button", { name: "재계산 실행" }))

    await eventually(() => expect(body.queryByRole("alertdialog")).toBeNull())
    const alert = main.getByRole("alert")
    expect(alert.textContent).toContain("서버에 문제가 생겼습니다")
    expect(tax.getByRole("button", { name: "세금 재계산" })).toBeTruthy()
    expect(postCalls(fetchMock)).toHaveLength(1)

    await click(within(alert).getByRole("button", { name: "다시 시도" }))

    await eventually(() => body.getByRole("alertdialog"))
    expect(postCalls(fetchMock)).toHaveLength(1)
  })

  it("이미 실행 중이라는 서버 거절(409)도 오류 줄로 보이고 요약은 그대로다", async () => {
    const { main, tax, body, dialog } = await openRecalc({
      [recalcRoute(THIS_YEAR)]: () => jsonResponse(apiErrorBody(409, "TAX_SUMMARY_ALREADY_RUNNING"), 409),
    })
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))

    await click(dialog().getByRole("button", { name: "재계산 실행" }))

    await eventually(() => main.getByRole("alert"))
    expect(main.getByRole("alert").textContent).toContain("다른 요청과 충돌했습니다")
    expect(tax.getByRole("table")).toBeTruthy()
  })

  // devkit:test-change 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘기는 step-4 선례대로 이 시험의 제한 시간만 15초, 단언 그대로
  it("접근성: 세금 탭과 재계산 확인 대화상자에 위반이 없다(axe-core, 색 대비 제외)", { timeout: 15_000 }, async () => {
    const { tax, body } = await openRecalc()
    await click(tax.getByRole("button", { name: "세금 재계산" }))
    await eventually(() => body.getByRole("alertdialog"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
