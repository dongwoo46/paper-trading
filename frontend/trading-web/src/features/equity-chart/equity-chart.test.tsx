import { within } from "@testing-library/dom"
import { afterEach, describe, expect, it } from "vitest"

import type { DailyBalance } from "@/shared/api/daily-balances"
import { requireDecimal } from "@/shared/lib/decimal"
import { cleanup, render } from "@/test/render"

import { EquityChart, EquityTooltip } from "./equity-chart"
import { buildEquitySeries } from "./equity-series"

// jsdom 에는 ResizeObserver 가 없어 recharts 가 차트의 초기 크기(shadcn ChartContainer 320x200)를 그대로 씀
afterEach(cleanup)

const row = (businessDate: string, totalAssetValue: string): DailyBalance => ({
  businessDate,
  cashBalance: requireDecimal("1"),
  stockMarketValue: requireDecimal("1"),
  totalAssetValue: requireDecimal(totalAssetValue),
  pnlAmount: requireDecimal("0"),
  pnlRate: "0" as DailyBalance["pnlRate"],
})

const tickTexts = (container: HTMLElement, axis: "xAxis" | "yAxis") =>
  [...container.querySelectorAll(`.recharts-${axis}-tick-labels .recharts-cartesian-axis-tick-value`)].map(
    (node) => node.textContent
  )

describe("EquityChart — 축 라벨은 서버 원문 문자열(DEC-03)", () => {
  const points = buildEquitySeries([
    row("2026-11-12", "1500000"),
    row("2026-11-13", "1610000.5000"),
    row("2026-11-14", "1550000"),
  ])

  it("X 축 눈금은 기준일 원문이다", async () => {
    const container = await render(<EquityChart points={points} />)

    expect(tickTexts(container, "xAxis")).toEqual(["2026-11-12", "2026-11-13", "2026-11-14"])
  })

  it("Y 축 눈금은 최저·최고 두 값의 서버 원문(자리 구분만)이고 소수 자릿수·지수 표기가 바뀌지 않는다", async () => {
    const container = await render(<EquityChart points={points} />)

    expect(tickTexts(container, "yAxis")).toEqual(["1,500,000", "1,610,000.5000"])
  })

  it("20자리 정수도 좌표가 근사돼도 라벨은 원문 그대로다", async () => {
    const big = buildEquitySeries([row("2026-11-12", "12345678901234567890.12"), row("2026-11-13", "1")])

    const container = await render(<EquityChart points={big} />)

    expect(tickTexts(container, "yAxis")).toContain("12,345,678,901,234,567,890.12")
  })

  it("점이 하나여도 그려진다", async () => {
    const container = await render(<EquityChart points={buildEquitySeries([row("2026-11-12", "100")])} />)

    expect(tickTexts(container, "xAxis")).toEqual(["2026-11-12"])
    expect(tickTexts(container, "yAxis")).toEqual(["100"])
  })

  it("차트는 그래프의 뜻을 글로 알린다(색·모양에만 기대지 않음)", async () => {
    const container = await render(<EquityChart points={points} />)

    const graphic = within(container).getByRole("img", { name: /자산 추이 그래프/ })
    expect(graphic.getAttribute("aria-label")).toContain("2026-11-12")
    expect(graphic.getAttribute("aria-label")).toContain("2026-11-14")
  })
})

describe("EquityTooltip — 툴팁도 서버 원문(DEC-03)", () => {
  const [point] = buildEquitySeries([row("2026-11-14", "12345678901234567890.12")])

  it("날짜와 총자산 원문 문자열을 자리 구분만 해서 보인다", async () => {
    const container = await render(<EquityTooltip active payload={[{ payload: point }]} />)

    expect(container.textContent).toContain("2026-11-14")
    expect(container.textContent).toContain("총자산 12,345,678,901,234,567,890.12")
  })

  it("활성이 아니거나 값이 없으면 아무것도 그리지 않는다", async () => {
    expect((await render(<EquityTooltip active={false} payload={[{ payload: point }]} />)).textContent).toBe("")
    expect((await render(<EquityTooltip active payload={[]} />)).textContent).toBe("")
    expect((await render(<EquityTooltip active />)).textContent).toBe("")
  })

  it("점 모양이 아닌 값이 오면 그리지 않는다(좌표 숫자로 값을 지어내지 않음)", async () => {
    const container = await render(<EquityTooltip active payload={[{ payload: { coordinate: 1.5 } }]} />)

    expect(container.textContent).toBe("")
  })
})
