import { describe, expect, it } from "vitest"

import type { DailyBalance } from "@/shared/api/daily-balances"
import { requireDecimal } from "@/shared/lib/decimal"

import { buildEquitySeries, equityAxis } from "./equity-series"

const row = (businessDate: string, totalAssetValue: string): DailyBalance => ({
  businessDate,
  cashBalance: requireDecimal("1"),
  stockMarketValue: requireDecimal("1"),
  totalAssetValue: requireDecimal(totalAssetValue),
  pnlAmount: requireDecimal("0"),
  pnlRate: "0" as DailyBalance["pnlRate"],
})

describe("buildEquitySeries — 일별 잔고 → 차트 점(DEC-03)", () => {
  it("기준일 오름차순으로 정렬하고 총자산 원문 문자열을 점마다 그대로 들고 간다", () => {
    const points = buildEquitySeries([
      row("2026-11-14", "1610000.5"),
      row("2026-11-12", "1500000"),
    ])

    expect(points.map((point) => [point.date, point.totalAssetValue])).toEqual([
      ["2026-11-12", "1500000"],
      ["2026-11-14", "1610000.5"],
    ])
  })

  it("좌표는 좌표 변환 함수의 결과다(차트에 들어가는 유일한 Number)", () => {
    const [point] = buildEquitySeries([row("2026-11-14", "1610000.5")])

    expect(point.coordinate).toBe(1610000.5)
  })

  it("20자리 정수는 좌표가 근사돼도 원문 문자열은 그대로 남는다", () => {
    const [point] = buildEquitySeries([row("2026-11-14", "12345678901234567890.12")])

    expect(point.totalAssetValue).toBe("12345678901234567890.12")
  })

  it("행이 없으면 빈 배열", () => {
    expect(buildEquitySeries([])).toEqual([])
  })
})

describe("equityAxis — 축 라벨도 서버 원문(좌표 → 원문 문자열 되찾기)", () => {
  it("눈금은 최저·최고 두 개이고, 각 눈금의 라벨 원문은 그 값의 서버 문자열이다", () => {
    const points = buildEquitySeries([
      row("2026-11-12", "1500000"),
      row("2026-11-13", "1610000.5000"),
      row("2026-11-14", "1550000"),
    ])

    const axis = equityAxis(points)

    expect(axis.ticks).toEqual([1500000, 1610000.5])
    expect(axis.valueAt.get(1500000)).toBe("1500000")
    expect(axis.valueAt.get(1610000.5)).toBe("1610000.5000")
  })

  it("점이 하나이거나 값이 모두 같으면 눈금 하나", () => {
    expect(equityAxis(buildEquitySeries([row("2026-11-12", "100")])).ticks).toEqual([100])
    expect(
      equityAxis(buildEquitySeries([row("2026-11-12", "100"), row("2026-11-13", "100")])).ticks
    ).toEqual([100])
  })

  it("점이 없으면 눈금도 없다", () => {
    expect(equityAxis([]).ticks).toEqual([])
  })

  it("자릿수가 넘어가는 값도 10진 크기로 최저·최고를 고른다(사전순이면 10000000 이 9999999.5 보다 작아져 뒤집힘)", () => {
    const axis = equityAxis(buildEquitySeries([row("2026-11-12", "9999999.5"), row("2026-11-13", "10000000")]))

    expect(axis.ticks).toEqual([9999999.5, 10000000])
    expect(axis.valueAt.get(9999999.5)).toBe("9999999.5")
    expect(axis.valueAt.get(10000000)).toBe("10000000")
  })

  it("자릿수가 넘어가는 값은 입력 순서가 뒤집혀도 같은 최저·최고다", () => {
    const axis = equityAxis(buildEquitySeries([row("2026-11-12", "10000000"), row("2026-11-13", "9999999.5")]))

    expect(axis.ticks).toEqual([9999999.5, 10000000])
  })

  it("최저·최고를 문자열 비교(음수 포함)로 고른다", () => {
    const axis = equityAxis(buildEquitySeries([row("2026-11-12", "-5"), row("2026-11-13", "10")]))

    expect(axis.ticks).toEqual([-5, 10])
  })
})
