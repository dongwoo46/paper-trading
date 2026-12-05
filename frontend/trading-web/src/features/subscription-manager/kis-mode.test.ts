import { describe, expect, it } from "vitest"

import { DEFAULT_KIS_MODE, resolveKisMode } from "./kis-mode"

describe("resolveKisMode — KIS 구독 관리 모드 고르기", () => {
  it("서버 기본 모드는 paper 다", () => {
    expect(DEFAULT_KIS_MODE).toBe("paper")
  })

  it("서버가 모드를 이름순(live, paper)으로 줘도 paper 가 있으면 paper 가 먼저다", () => {
    expect(resolveKisMode(["live", "paper"], null)).toBe("paper")
  })

  it("모드 목록을 아직 못 받았으면 서버 기본 모드", () => {
    expect(resolveKisMode([], null)).toBe("paper")
  })

  it("paper 가 없으면 있는 첫 모드(없는 모드를 지어내지 않음)", () => {
    expect(resolveKisMode(["live"], null)).toBe("live")
  })

  it("사람이 고른 모드가 목록에 있으면 그 모드", () => {
    expect(resolveKisMode(["live", "paper"], "live")).toBe("live")
  })

  it("고른 모드가 목록에서 사라졌으면 다시 paper 우선으로", () => {
    expect(resolveKisMode(["paper"], "live")).toBe("paper")
  })
})
