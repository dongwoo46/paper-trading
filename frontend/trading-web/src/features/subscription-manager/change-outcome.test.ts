import { describe, expect, it } from "vitest"

import { ApiError } from "@/shared/api/error"

import { describeChange, describeFailure, isResultUnknown } from "./change-outcome"

describe("describeChange — 서버 상태 문자열 → 성공·실패 판정", () => {
  it.each(["added", "already_added", "already_exists"])("구독 %s 는 성공(이미 구독 중이어도 결과는 같음)", (status) => {
    expect(describeChange("subscribe", status)).toEqual({ ok: true, title: "구독했습니다" })
  })

  it.each(["removed", "already_removed", "not_found"])("해지 %s 는 성공(이미 없어도 결과는 같음)", (status) => {
    expect(describeChange("unsubscribe", status)).toEqual({ ok: true, title: "해지했습니다" })
  })

  it.each([
    ["limit_exceeded", "구독 한도를 넘었습니다"],
    ["not_in_catalog", "카탈로그에 없는 항목입니다"],
    ["invalid_input", "요청 값이 올바르지 않습니다"],
    ["invalid_symbol", "요청 값이 올바르지 않습니다"],
    ["invalid_mode", "요청 값이 올바르지 않습니다"],
  ])("거절 상태 %s 는 «요청 실패: 사유»", (status, reason) => {
    expect(describeChange("subscribe", status)).toEqual({ ok: false, title: `요청 실패: ${reason}` })
  })

  it("모르는 상태는 성공으로 단정하지 않고 상태 글자를 사유로 보인다", () => {
    expect(describeChange("subscribe", "weird")).toEqual({ ok: false, title: "요청 실패: 알 수 없는 응답 상태 weird" })
  })

  it("구독 요청에 해지 성공 상태(removed)가 와도 성공으로 보지 않는다", () => {
    expect(describeChange("subscribe", "removed").ok).toBe(false)
  })
})

describe("isResultUnknown — 서버가 계속 돌고 있을 수 있어 실패로 단정할 수 없는 응답", () => {
  const httpError = (status: number) =>
    new ApiError({ kind: "http", status, code: null, service: "unknown", userMessage: "x", rawMessage: null })
  const networkError = new ApiError({ kind: "network", status: 0, code: null, service: "unknown", userMessage: "x", rawMessage: null })

  it.each([502, 504])("게이트웨이 %i 는 결과를 모름", (status) => {
    expect(isResultUnknown(httpError(status))).toBe(true)
  })

  it("연결 끊김·제한 시간(network)도 결과를 모름", () => {
    expect(isResultUnknown(networkError)).toBe(true)
  })

  it.each([400, 404, 500, 503])("%i 는 실패로 본다(서버가 받아 처리하고 오류를 돌려줌)", (status) => {
    expect(isResultUnknown(httpError(status))).toBe(false)
  })

  it("ApiError 가 아닌 예외는 모름이 아니라 실패다", () => {
    expect(isResultUnknown(new Error("x"))).toBe(false)
  })
})

describe("describeFailure — 요청 자체가 실패", () => {
  it("ApiError 는 사용자 문구를 사유로", () => {
    const error = new ApiError({
      kind: "http",
      status: 500,
      code: null,
      service: "collector-api",
      userMessage: "서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.",
      rawMessage: "secret internal",
    })

    expect(describeFailure(error)).toBe("요청 실패: 서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.")
  })

  it("ApiError 가 아닌 예외는 메시지를 싣지 않는다", () => {
    expect(describeFailure(new Error("내부 값 abc"))).toBe("요청 실패: 요청을 처리하지 못했습니다")
  })
})
