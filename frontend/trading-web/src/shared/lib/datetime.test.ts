import { describe, expect, it } from "vitest"

import { formatLocalDateTime, localDateString } from "./datetime"

describe("formatLocalDateTime", () => {
  it("ISO 시각을 브라우저 현지 «YYYY-MM-DD HH:MM:SS» 로 보인다(소수 초는 버림)", () => {
    const local = new Date(2026, 10, 15, 13, 2, 3, 456)

    expect(formatLocalDateTime(local.toISOString())).toBe("2026-11-15 13:02:03")
  })

  it("UTC 오프셋이 붙은 시각도 같은 순간의 현지 시각으로 보인다", () => {
    const local = new Date(2026, 0, 5, 0, 0, 9)
    const offsetText = `${local.toISOString().slice(0, 19)}+00:00`

    expect(formatLocalDateTime(offsetText)).toBe("2026-01-05 00:00:09")
  })

  it("해석할 수 없는 값은 원문 그대로 둔다(값을 지어내지 않음)", () => {
    expect(formatLocalDateTime("어제")).toBe("어제")
  })

  it("값이 없으면 «-»", () => {
    expect(formatLocalDateTime(null)).toBe("-")
    expect(formatLocalDateTime(undefined)).toBe("-")
  })
})

describe("localDateString", () => {
  it("현지 달력 날짜를 «YYYY-MM-DD» 로 만든다(자정 직전도 같은 날)", () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59, 59))).toBe("2026-01-05")
    expect(localDateString(new Date(2026, 11, 31, 0, 0, 0))).toBe("2026-12-31")
  })
})
