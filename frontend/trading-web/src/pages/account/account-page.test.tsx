import { within } from "@testing-library/dom"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER_NUMBERED,
  ACCOUNT_LOCAL,
  dailyBalance,
  listBody,
  position,
} from "@/test/fixtures/backend-responses"
import { chooseOption, click, eventually } from "@/test/interact"
import { cleanup } from "@/test/render"
import { renderApp } from "@/test/render-app"
import { deferredResponse, jsonResponse, type RouteHandler } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

type Responses = Record<string, RouteHandler | string>

/** 계좌 1(LOCAL) 화면이 부르는 경로 전부, 필요한 것만 덮어쓴다 */
const localRoutes = (overrides: Responses = {}): Responses => ({
  "/api/v1/accounts/1": ACCOUNT_LOCAL,
  "/api/v1/accounts/1/positions": listBody(position()),
  "/api/accounts/1/daily-balances": listBody(
    dailyBalance({ businessDate: '"2026-11-13"', totalAssetValue: "1500000" }),
    dailyBalance()
  ),
  ...overrides,
})

async function openAccountPage(responses: Responses = localRoutes(), storage = {}) {
  const app = await renderApp({ path: "/accounts", responses, storage })
  const main = within(app.view.getByRole("main"))
  return { ...app, main }
}

type Scope = ReturnType<typeof within>

/** 영역이 이미 그려진 뒤(eventually 안에서) 쓰는 동기 조회 */
const region = (main: Scope, name: string) => within(main.getByRole("region", { name }))

/** 계좌 목록이 와야 영역이 그려지므로 기다렸다가 돌려준다 */
async function findRegion(main: Scope, name: string) {
  await eventually(() => region(main, name))
  return region(main, name)
}

/** 종목 코드가 있는 행이 그려질 때까지 기다려 그 행의 셀을 돌려준다 */
async function cellsOfRow(positions: Scope, ticker: string) {
  await eventually(() => positions.getByRole("row", { name: new RegExp(ticker) }))
  return within(positions.getByRole("row", { name: new RegExp(ticker) })).getAllByRole("cell")
}

const POSITION_COLUMNS = [
  "종목",
  "시장",
  "수량",
  "잠금 수량",
  "평균단가",
  "현재가",
  "평가금액",
  "미실현 손익",
  "수익률",
  "가격소스",
  // devkit:test-change 행 끝 «주문» 버튼(v2 §3-8, 사람 결정 2026-11-15 L17)으로 «작업» 열이 늘어 열 머리 10개 → 11개
  "작업",
]

describe("계좌 요약 영역(v3 §5-1·§5-2)", () => {
  it("계좌명·모드 배지·모드 설명·활성 여부를 보인다(LOCAL 은 계좌번호가 없어 «-»)", async () => {
    const { main } = await openAccountPage()

    const summary = await findRegion(main, "계좌 요약")
    await eventually(() => summary.getByText("로컬 주식"))
    expect(summary.getByText("LOCAL", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(summary.getByText("로컬 체결 엔진")).toBeTruthy()
    expect(summary.getByText("활성")).toBeTruthy()
    expect(within(summary.getByRole("group", { name: "계좌번호" })).getByText("-")).toBeTruthy()
  })

  it("KIS 모의 계좌는 «KIS 모의» 배지와 가운데 자리를 가린 계좌번호를 보인다(AS-01)", async () => {
    const { main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/2": ACCOUNT_KIS_PAPER_NUMBERED,
        "/api/v1/accounts/2/positions": "[]",
        "/api/accounts/2/daily-balances": "[]",
      }),
      { selectedAccountId: "2" }
    )

    const summary = await findRegion(main, "계좌 요약")
    await eventually(() => summary.getByText("한국투자증권 모의투자 연동"))
    expect(summary.getByText("KIS 모의", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(within(summary.getByRole("group", { name: "계좌번호" })).getByText("12****78-01")).toBeTruthy()
    expect(main.queryByText("12345678-01")).toBeNull()
  })

  it("예수금·홀드 금액·가용 예수금을 서버 값 그대로 보이고 가용 예수금 보조 문구를 붙인다", async () => {
    const { main } = await openAccountPage()

    const summary = await findRegion(main, "계좌 요약")
    await eventually(() => summary.getByRole("group", { name: "예수금" }))
    expect(within(summary.getByRole("group", { name: "예수금" })).getByText("1,000,000원")).toBeTruthy()
    expect(within(summary.getByRole("group", { name: "홀드 금액" })).getByText("99,999.5원")).toBeTruthy()
    const available = within(summary.getByRole("group", { name: "가용 예수금" }))
    expect(available.getByText("900,000.5원")).toBeTruthy()
    expect(available.getByText("가용 예수금 = 예수금 − 홀드 금액")).toBeTruthy()
  })

  it("비활성 계좌는 «비활성» 으로 보인다", async () => {
    const { main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/1": ACCOUNT_LOCAL.replace('"isActive":true', '"isActive":false'),
      })
    )

    await eventually(() => region(main, "계좌 요약").getByText("비활성"))
  })
})

describe("자산 현황 영역(DEC-06, 일별 잔고 마지막 행)", () => {
  it("기준일이 가장 늦은 행의 값을 «YYYY-MM-DD 기준» 과 함께 보인다", async () => {
    const { main } = await openAccountPage()

    const assets = await findRegion(main, "자산 현황")
    await eventually(() => assets.getByText("2026-11-14 기준"))
    expect(within(assets.getByRole("group", { name: "총자산" })).getByText("1,610,000.5원")).toBeTruthy()
    expect(within(assets.getByRole("group", { name: "평가금액" })).getByText("710,000원")).toBeTruthy()
  })

  it("일별 잔고 pnlAmount·pnlRate 는 «미실현 손익»·«누적 수익률» 로 보이지 않는다(사용자 결정 2026-11-15, 서버 뜻이 총자산 − 예수금)", async () => {
    const { main } = await openAccountPage()

    const assets = await findRegion(main, "자산 현황")
    await eventually(() => assets.getByText("2026-11-14 기준"))
    expect(assets.queryByRole("group", { name: "미실현 손익" })).toBeNull()
    expect(assets.queryByRole("group", { name: "누적 수익률" })).toBeNull()
    expect(assets.queryByText("+610,000.5원")).toBeNull()
    expect(assets.queryByText("+61.00%")).toBeNull()
  })

  it("일별 잔고가 없으면 값 없이 빈 상태 문구만 보인다", async () => {
    const { main } = await openAccountPage(localRoutes({ "/api/accounts/1/daily-balances": "[]" }))

    const assets = await findRegion(main, "자산 현황")
    await eventually(() => assets.getByText("일별 잔고가 없어 표시할 수 없습니다"))
    expect(assets.queryByText(/기준/)).toBeNull()
    expect(assets.queryByRole("group")).toBeNull()
  })

  it("일별 잔고 요청이 실패해도 예수금 영역은 그대로 보이고 이 영역만 «다시 시도» 한다", async () => {
    let calls = 0
    const { main } = await openAccountPage(
      localRoutes({
        "/api/accounts/1/daily-balances": () => {
          calls += 1
          return calls === 1
            ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
            : jsonResponse(listBody(dailyBalance()))
        },
      })
    )
    const assets = await findRegion(main, "자산 현황")
    await eventually(() => assets.getByRole("alert"))
    expect(region(main, "계좌 요약").getByText("로컬 주식")).toBeTruthy()

    await click(assets.getByRole("button", { name: "다시 시도" }))

    await eventually(() => assets.getByText("2026-11-14 기준"))
    expect(calls).toBe(2)
  })
})

describe("포지션 영역(v3 §5-3, EDGE-06·EDGE-09)", () => {
  it("열 머리가 v3 §5 정의와 같고 비중·당일손익·합계 행은 없다(§11 API 대기)", async () => {
    const { main } = await openAccountPage()

    const positions = await findRegion(main, "포지션")
    await eventually(() => positions.getByRole("table"))
    expect(positions.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(
      POSITION_COLUMNS
    )
    expect(positions.queryByText(/비중|당일손익|합계/)).toBeNull()
  })

  it("행을 서버 값 그대로 보인다: 수량 + «매도 가능 N» 보조 줄, 잠금 수량, 손익 부호·tone", async () => {
    const { main } = await openAccountPage()

    const positions = await findRegion(main, "포지션")
    const cells = await cellsOfRow(positions, "005930")
    expect(cells.map((cell) => cell.textContent)).toEqual([
      "005930",
      "KOSPI",
      "10매도 가능 7",
      "3",
      "70,000.5000",
      "71,000",
      "710,000",
      "+9,995",
      "+1.43%",
      "실시간",
      "주문",
    ])
    expect(within(cells[2]).getByText("매도 가능 7")).toBeTruthy()
    expect(within(cells[7]).getByText("+9,995").className).toContain("text-tone-rise")
    expect(within(cells[8]).getByText("+1.43%").className).toContain("text-tone-rise")
  })

  it("손실은 «-» 부호와 하락 tone 으로 보인다", async () => {
    const { main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/1/positions": listBody(
          position({ unrealizedPnl: "-5000.5", returnRate: "-0.0123" })
        ),
      })
    )

    const positions = await findRegion(main, "포지션")
    await eventually(() => positions.getByText("-5,000.5"))
    expect(positions.getByText("-5,000.5").className).toContain("text-tone-fall")
    expect(positions.getByText("-1.23%").className).toContain("text-tone-fall")
  })

  it("현재가가 없으면(UNKNOWN) 현재가·평가금액·손익·수익률이 «-» 이다(EDGE-06)", async () => {
    const { main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/1/positions": listBody(
          position({
            currentPrice: "null",
            evaluationAmount: "null",
            unrealizedPnl: "null",
            returnRate: "null",
            priceSource: '"UNKNOWN"',
            priceUpdatedAt: "null",
          })
        ),
      })
    )

    const positions = await findRegion(main, "포지션")
    const cells = await cellsOfRow(positions, "005930")
    expect(cells.slice(5, 9).map((cell) => cell.textContent)).toEqual(["-", "-", "-", "-"])
  })

  it("시세가 오래됐으면(REDIS_STALE) 마지막 값과 갱신 시각을 «지연» 으로 보인다(EDGE-06)", async () => {
    const updatedAt = new Date(2026, 10, 15, 10, 20, 30).toISOString()
    const { main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/1/positions": listBody(
          position({ priceSource: '"REDIS_STALE"', priceUpdatedAt: `"${updatedAt}"` })
        ),
      })
    )

    const positions = await findRegion(main, "포지션")
    await eventually(() => positions.getByText("지연"))
    expect(positions.getByText("2026-11-15 10:20:30 기준")).toBeTruthy()
    expect(positions.getByText("71,000")).toBeTruthy()
  })

  it("좁은 폭 대비: 가로 스크롤 틀 + 첫 열 고정, 열은 줄지 않는다(EDGE-09)", async () => {
    const { main } = await openAccountPage()

    const positions = await findRegion(main, "포지션")
    await eventually(() => positions.getByRole("table"))
    const container = positions.getByRole("table").closest("[data-slot='table-container']")
    expect(container?.className).toContain("overflow-x-auto")
    const firstHeader = positions.getAllByRole("columnheader")[0]
    expect(firstHeader.className).toContain("sticky")
    expect(firstHeader.className).toContain("left-0")
    expect(positions.getAllByRole("columnheader")).toHaveLength(POSITION_COLUMNS.length)
  })

  it("포지션이 없으면 빈 상태 문구를 보인다", async () => {
    const { main } = await openAccountPage(localRoutes({ "/api/v1/accounts/1/positions": "[]" }))

    await eventually(() => region(main, "포지션").getByText("보유 포지션이 없습니다"))
  })

  it("불러오는 동안은 제목을 두고 로딩 표시만 보인다", async () => {
    const pending = deferredResponse()
    const { main } = await openAccountPage(
      localRoutes({ "/api/v1/accounts/1/positions": () => pending.promise })
    )

    const positions = await findRegion(main, "포지션")
    expect(positions.getByRole("status")).toBeTruthy()
    expect(positions.queryByRole("table")).toBeNull()
  })

  it("요청이 실패하면 사용자 문구와 «다시 시도» 를 보이고 누르면 다시 요청한다(§6 2행)", async () => {
    let calls = 0
    const { main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/1/positions": () => {
          calls += 1
          return calls === 1
            ? jsonResponse('{"status":500,"code":"X","message":"내부 오류 원문"}', 500)
            : jsonResponse(listBody(position()))
        },
      })
    )
    const positions = await findRegion(main, "포지션")
    await eventually(() => positions.getByRole("alert"))
    expect(positions.getByText("서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.")).toBeTruthy()

    await click(positions.getByRole("button", { name: "다시 시도" }))

    await eventually(() => positions.getByRole("table"))
    expect(calls).toBe(2)
  })
})

describe("v3 §11 «API 대기» 영역은 만들지 않는다(RULE-13)", () => {
  it("초기 자본·실현 손익·매입금액·52주·처리 상태·확인함이 어디에도 없다", async () => {
    const { main } = await openAccountPage()
    await eventually(() => region(main, "포지션").getByRole("table"))

    for (const text of [/초기 자본/, /^실현 손익$/, /매입금액/, /52주/, /처리 상태/, /확인함/, /당일손익/]) {
      expect(main.queryByText(text), String(text)).toBeNull()
    }
    expect(main.queryByRole("region", { name: "원장 대사" })).toBeNull()
  })
})

describe("계좌 없음·계좌 전환", () => {
  it("계좌가 하나도 없으면 스켈레톤이 끝나고 «계좌 없음» 빈 상태가 된다", async () => {
    const { main } = await openAccountPage({ "/api/v1/accounts": "[]" })

    await eventually(() => main.getByText("계좌 없음"))
    expect(main.queryByRole("status")).toBeNull()
  })

  it("계좌를 바꾸는 중 옛 계좌의 늦은 응답이 새 계좌 화면을 덮지 않는다(EDGE-03)", async () => {
    const oldAccountPositions = deferredResponse()
    const { view, main } = await openAccountPage(
      localRoutes({
        "/api/v1/accounts/1/positions": () => oldAccountPositions.promise,
        "/api/v1/accounts/2": ACCOUNT_KIS_PAPER_NUMBERED,
        "/api/v1/accounts/2/positions": listBody(position({ ticker: '"000660"' })),
        "/api/accounts/2/daily-balances": "[]",
      })
    )
    const header = within(view.getByRole("banner"))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))

    await chooseOption(header.getByRole("combobox", { name: "계좌" }), "2")
    await eventually(() => main.getByText("000660"))
    oldAccountPositions.resolve(jsonResponse(listBody(position({ ticker: '"005930"' }))))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(main.queryByText("005930")).toBeNull()
    expect(main.getByText("000660")).toBeTruthy()
  })
})

// devkit:test-change step-4 재리뷰 — 부하 속 전체 스위트에서 axe 실행이 기본 5초를 넘겨(단독 통과) 이 describe 의 제한 시간만 15초로, 단언은 그대로
describe("접근성(axe-core, 색 대비 제외)", { timeout: 15_000 }, () => {
  it("계좌·포지션 화면에 위반이 없다", async () => {
    const { main } = await openAccountPage()
    await eventually(() => region(main, "포지션").getByRole("table"))
    await eventually(() => region(main, "자산 현황").getByText("2026-11-14 기준"))

    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
