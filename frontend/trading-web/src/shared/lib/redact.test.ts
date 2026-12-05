import { describe, expect, it } from "vitest"

import { redactSensitiveText } from "./redact"

// P5 golden: 화면에 보이는 오류 원문의 계좌번호 형식·토큰 모양 가림(RULE-11)
describe("redactSensitiveText — 계좌번호", () => {
  it.each([
    ["12345678-01", "12****78-01"],
    ["계좌 12345678-01 조회 실패", "계좌 12****78-01 조회 실패"],
    [
      "원장 11111111-01, 브로커 22222222-02 불일치",
      "원장 11****11-01, 브로커 22****22-02 불일치",
    ],
  ])("계좌번호 형식 %s → %s", (input, expected) => {
    expect(redactSensitiveText(input)).toBe(expected)
  })

  it("형식이 다른 긴 숫자열(10자리 이상)은 전체를 가린다", () => {
    expect(redactSensitiveText("계좌 1234567801 거부")).toBe("계좌 ******** 거부")
    expect(redactSensitiveText("번호 123-45-678901")).toBe("번호 ********")
  })

  it("날짜·짧은 숫자·주문 번호는 그대로 둔다", () => {
    expect(redactSensitiveText("2026-11-15 주문 12345 실패")).toBe(
      "2026-11-15 주문 12345 실패"
    )
  })
})

describe("redactSensitiveText — 토큰 모양", () => {
  it("Bearer 토큰 값을 가린다", () => {
    expect(redactSensitiveText("Authorization: Bearer abc123DEF456ghi789")).toBe(
      "Authorization: Bearer ********"
    )
  })

  it("JWT 모양(점 3구간)을 가린다", () => {
    // 시험용 가짜 JWT, 커밋 비밀값 검사 오탐 회피용 조각 결합
    const jwt = ["eyJhbGciOiJIUzI1NiJ9", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", "dBjftJeZ4CVPmB92K27uhbUJU1p1r"].join(".")
    expect(redactSensitiveText(`토큰 ${jwt} 만료`)).toBe("토큰 ******** 만료")
  })

  it.each([
    ['{"access_token":"abcDEF123456"}', '{"access_token":"********"}'],
    ["appkey=PSabc123xyz&mode=paper", "appkey=********&mode=paper"],
    ["app_secret: s3cr3tValue", "app_secret: ********"],
    ["api-key = k-12345", "api-key = ********"],
  ])("키=값 형태 %s → %s", (input, expected) => {
    expect(redactSensitiveText(input)).toBe(expected)
  })

  it("글자·숫자가 섞인 32자 이상 불투명 문자열을 가린다", () => {
    const opaque = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8"
    expect(redactSensitiveText(`키 ${opaque} 거부`)).toBe("키 ******** 거부")
  })

  it("긴 일반 단어·경로는 그대로 둔다", () => {
    expect(redactSensitiveText("InsufficientAvailableDepositException")).toBe(
      "InsufficientAvailableDepositException"
    )
    expect(redactSensitiveText("/api/v1/accounts/1/orders/open-orders/list")).toBe(
      "/api/v1/accounts/1/orders/open-orders/list"
    )
  })
})

describe("redactSensitiveText — 성질", () => {
  it("이미 가린 결과를 다시 넣어도 같다(멱등)", () => {
    const once = redactSensitiveText("계좌 12345678-01 Bearer abc123DEF456ghi789")
    expect(redactSensitiveText(once)).toBe(once)
  })

  it("민감 값이 없으면 입력 그대로다", () => {
    expect(redactSensitiveText("주문을 찾을 수 없습니다.")).toBe(
      "주문을 찾을 수 없습니다."
    )
    expect(redactSensitiveText("")).toBe("")
  })
})

// T1: camelCase·합성 키, Basic 인증, `/` 포함 base64 비밀값
describe("redactSensitiveText — 키 표기 변형(T1)", () => {
  it.each([
    ['{"accessToken":"abc123short"}', '{"accessToken":"********"}'],
    ["refreshToken=xyZ9876qwe", "refreshToken=********"],
    ["clientSecret: s3cr3tVal", "clientSecret: ********"],
    ["client_secret=s3cr3tVal&grant=x", "client_secret=********&grant=x"],
    ["id_token=abc123", "id_token=********"],
    ['{"appSecret":"zz9"}', '{"appSecret":"********"}'],
    ['{"approvalKey":"k1"}', '{"approvalKey":"********"}'],
    ['{"user_password":"pw1"}', '{"user_password":"********"}'],
    ['\\"accessToken\\":\\"abc123short\\"', '\\"accessToken\\":\\"********\\"'],
  ])("키=값 %s → %s", (input, expected) => {
    expect(redactSensitiveText(input)).toBe(expected)
  })

  it("Authorization 헤더의 Basic 값(32자 미만·`/` 포함)을 가린다", () => {
    expect(redactSensitiveText("Authorization: Basic dXNlcjpwYS9zcw==")).toBe(
      "Authorization: Basic ********"
    )
  })

  it("일반 문장의 Basic 단어는 그대로 둔다", () => {
    expect(redactSensitiveText("Basic information is required")).toBe(
      "Basic information is required"
    )
  })

  it("`/`·`=` 를 포함한 base64 비밀값(32자 이상, 대소문자·숫자 혼합)을 가린다", () => {
    expect(redactSensitiveText("secret blob a1B2c3D4e5F6g7H8/i9J0k1L2m3N4o5P6q7R8s9T0==")).toBe(
      "secret blob ********"
    )
  })

  it("`token` 이 이름에 없는 일반 키=값은 그대로 둔다", () => {
    expect(redactSensitiveText("mode=KIS_PAPER&symbol=005930")).toBe(
      "mode=KIS_PAPER&symbol=005930"
    )
  })
})

// T2: 8자리 본번 단독, 글자·밑줄에 붙은 10자리, 경계값
describe("redactSensitiveText — 계좌 본번·경계값(T2·T18)", () => {
  it.each([
    ["CANO=12345678 ACNT_PRDT_CD=01", "CANO=12****78 ACNT_PRDT_CD=01"],
    ["계좌 12345678 조회 실패", "계좌 12****78 조회 실패"],
    ["acct_1234567801 거부", "acct_******** 거부"],
    ["order1234567801x", "order********x"],
  ])("%s → %s", (input, expected) => {
    expect(redactSensitiveText(input)).toBe(expected)
  })

  it.each([
    ["7자리 1234567", "7자리 1234567"],
    ["8자리 12345678", "8자리 12****78"],
    ["9자리 123456789", "9자리 123456789"],
    ["10자리 1234567890", "10자리 ********"],
  ])("숫자 자릿수 경계 %s → %s", (input, expected) => {
    expect(redactSensitiveText(input)).toBe(expected)
  })

  it("불투명 문자열은 31자는 그대로, 32자부터 가린다", () => {
    const thirtyOne = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p"
    expect(thirtyOne).toHaveLength(31)
    expect(redactSensitiveText(`키 ${thirtyOne} 끝`)).toBe(`키 ${thirtyOne} 끝`)
    expect(redactSensitiveText(`키 ${thirtyOne}6 끝`)).toBe("키 ******** 끝")
  })

  it("새 규칙도 멱등이다", () => {
    const once = redactSensitiveText("CANO=12345678 accessToken=abc Basic dXNlcjpwYS9zcw==")
    expect(redactSensitiveText(once)).toBe(once)
  })
})
