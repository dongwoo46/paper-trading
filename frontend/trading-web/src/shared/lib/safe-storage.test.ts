import { afterEach, describe, expect, it, vi } from "vitest"

import { stubLocalStorage } from "@/test/memory-storage"

import { readStorage, writeStorage } from "./safe-storage"

afterEach(() => {
  vi.unstubAllGlobals()
})

const domError = (name: string) => () => {
  throw new DOMException("blocked", name)
}

describe("safe-storage — 저장소를 못 써도 앱은 그려진다(T8)", () => {
  it("정상 저장소는 읽고 쓴다", () => {
    stubLocalStorage()

    writeStorage("k", "v")

    expect(readStorage("k")).toBe("v")
    expect(readStorage("none")).toBeNull()
  })

  it("localStorage 가 null 이면 읽기는 null, 쓰기는 무시한다", () => {
    vi.stubGlobal("localStorage", null)

    expect(readStorage("k")).toBeNull()
    expect(() => writeStorage("k", "v")).not.toThrow()
  })

  it.each(["SecurityError", "QuotaExceededError"])("%s 는 읽기 null·쓰기 무시로 낮춘다", (name) => {
    vi.stubGlobal("localStorage", { getItem: domError(name), setItem: domError(name) })

    expect(readStorage("k")).toBeNull()
    expect(() => writeStorage("k", "v")).not.toThrow()
  })

  it("localStorage 속성 접근 자체가 SecurityError 여도 낮춘다", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: domError("SecurityError"),
    })

    expect(readStorage("k")).toBeNull()
    expect(() => writeStorage("k", "v")).not.toThrow()
    Reflect.deleteProperty(globalThis, "localStorage")
  })

  it("그 밖의 예외는 삼키지 않고 던진다", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new RangeError("bug")
      },
    })

    expect(() => readStorage("k")).toThrow(RangeError)
  })
})
