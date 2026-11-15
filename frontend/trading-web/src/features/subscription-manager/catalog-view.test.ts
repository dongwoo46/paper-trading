import { describe, expect, it } from "vitest"

import type { SourceRow } from "@/shared/api/subscription-sources"

import { filterRows, marketOptions, PAGE_SIZE, visibleRows, withSubscribedState } from "./catalog-view"

const row = (code: string, market: string | null, subscribed: boolean | null = null): SourceRow => ({
  code,
  name: `이름 ${code}`,
  market,
  subscribed,
})

describe("withSubscribedState — 구독 여부 합치기", () => {
  it("항목에 구독 여부가 있으면 그 값, 없으면(KIS 카탈로그) 구독 중 목록의 코드로 정한다", () => {
    const rows = [row("A", "KOSPI", false), row("B", "KOSPI", null), row("C", "KOSPI", null)]

    const result = withSubscribedState(rows, new Set(["B"]))

    expect(result.map((item) => item.isSubscribed)).toEqual([false, true, false])
  })
})

// devkit:test-change step-6 리뷰 P05·P04 사람 결정(2026-11-16) — 시장 필터는 서버 파라미터로 보내 500건으로 자르기 전에 거르므로 화면에서 거르는 것은 구독 상태뿐이고, 선택지는 고른 시장을 항상 포함
describe("marketOptions — 시장 필터 선택지", () => {
  it("불러온 항목의 시장을 중복 없이 정렬해 돌려준다(없는 시장은 빠짐)", () => {
    expect(marketOptions([row("A", "NASDAQ"), row("B", "KOSPI"), row("C", "NASDAQ"), row("D", null)], "")).toEqual([
      "KOSPI",
      "NASDAQ",
    ])
  })

  it("고른 시장은 불러온 항목에 없어도 선택지에 남는다(선택 칸과 실제 필터가 어긋나지 않음)", () => {
    expect(marketOptions([row("A", "KOSPI")], "KOSDAQ")).toEqual(["KOSDAQ", "KOSPI"])
  })

  it("고른 시장이 이미 있으면 중복하지 않는다", () => {
    expect(marketOptions([row("A", "KOSPI")], "KOSPI")).toEqual(["KOSPI"])
  })
})

describe("filterRows — 구독 상태 필터(서버 요청 없이 받은 목록에서)", () => {
  const rows = withSubscribedState(
    [row("A", "KOSPI", true), row("B", "KOSPI", false), row("C", "KOSDAQ", true), row("D", null, false)],
    new Set()
  )

  it("필터가 없으면 전부", () => {
    expect(filterRows(rows, "all").map((item) => item.code)).toEqual(["A", "B", "C", "D"])
  })

  it("구독 상태 필터: 구독 중 / 미구독", () => {
    expect(filterRows(rows, "subscribed").map((item) => item.code)).toEqual(["A", "C"])
    expect(filterRows(rows, "unsubscribed").map((item) => item.code)).toEqual(["B", "D"])
  })
})

describe("visibleRows — 20건씩 더보기", () => {
  const rows = Array.from({ length: 45 }, (_, index) => ({ ...row(`C${index}`, "KOSPI"), isSubscribed: false }))

  it("한 번에 20건씩", () => {
    expect(PAGE_SIZE).toBe(20)
    expect(visibleRows(rows, PAGE_SIZE)).toHaveLength(20)
    expect(visibleRows(rows, PAGE_SIZE * 2)).toHaveLength(40)
  })

  it("보이는 개수가 전체를 넘으면 전체(없는 행을 만들지 않음)", () => {
    expect(visibleRows(rows, PAGE_SIZE * 3)).toHaveLength(45)
  })

  it("앞에서부터 순서 그대로", () => {
    expect(visibleRows(rows, 3).map((item) => item.code)).toEqual(["C0", "C1", "C2"])
  })
})
