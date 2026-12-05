import { maskAccountNumber } from "./mask"

// 가림 표지, mask.ts 의 형식 이상 값 표지와 같은 길이
const MASK = "********"

const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]*/g
const BEARER = /\b(Bearer\s+)[\w.~+/=-]+/gi
// Basic 은 일반 문장에도 나오는 단어라 Authorization 머리말이 있을 때만
const BASIC_AUTH = /\b(Authorization["']?\s*[:=]\s*["']?Basic\s+)[^\s"',}&]+/gi
// 키 이름 앞뒤에 글자가 붙은 camelCase·합성 키(accessToken, client_secret, user_password)까지, 이스케이프된 JSON 따옴표 허용
// 앞뒤 글자 수에 상한(40): 상한이 없으면 구분자 없는 긴 입력에서 시작 위치마다 끝까지 훑어 2차 시간(200KB 에 60초 실측)
const KEY_VALUE =
  /\b([\w-]{0,40}(?:token|secret|passw(?:or)?d|credential|(?:app|api|approval|access|private)[_-]?key)[\w-]{0,40}\\?["']?\s*[:=]\s*\\?["']?)[^\s"',}&\\]+/gi
const ACCOUNT_NUMBER = /(?<![\d-])\d{8}-\d{2}(?![\d-])/g
// 계좌 본번 8자리 단독(KIS CANO), 앞뒤가 숫자가 아니면 글자·밑줄에 붙어도 가림
const ACCOUNT_BASE = /(?<!\d)(\d{2})\d{4}(\d{2})(?!\d)/g
const LONG_DIGITS = /(?<!\d)\d[\d-]{8,}\d(?!\d)/g
// base64 비밀값의 `/` 까지 포함
const OPAQUE = /[A-Za-z0-9_+/=-]{32,}/g

// 날짜(2026-11-15)·짧은 주문 번호 보존을 위한 최소 자릿수
const MIN_ID_DIGITS = 10

const digitCount = (text: string): number => text.replace(/\D/g, "").length

const maskLongDigits = (found: string): string =>
  digitCount(found) >= MIN_ID_DIGITS ? MASK : found

// 글자만(긴 예외 클래스 이름) 또는 숫자만인 문자열은 토큰으로 보지 않음,
// `/` 가 들어 있으면 경로(/api/v1/accounts/1/...)와 구분하려고 대문자·소문자·숫자 셋을 모두 요구
function looksOpaque(found: string): boolean {
  const hasDigit = /\d/.test(found)
  if (!found.includes("/")) return hasDigit && /[A-Za-z]/.test(found)
  return hasDigit && /[a-z]/.test(found) && /[A-Z]/.test(found)
}

const maskOpaque = (found: string): string => (looksOpaque(found) ? MASK : found)

/** P5·RULE-11 서버 오류 원문의 계좌번호 형식·토큰 모양 가림, 같은 입력에 몇 번 적용해도 결과 동일 */
export function redactSensitiveText(text: string): string {
  return text
    .replace(JWT, MASK)
    .replace(BEARER, `$1${MASK}`)
    .replace(BASIC_AUTH, `$1${MASK}`)
    .replace(KEY_VALUE, `$1${MASK}`)
    .replace(ACCOUNT_NUMBER, (found) => maskAccountNumber(found))
    .replace(LONG_DIGITS, maskLongDigits)
    .replace(ACCOUNT_BASE, "$1****$2")
    .replace(OPAQUE, maskOpaque)
}
