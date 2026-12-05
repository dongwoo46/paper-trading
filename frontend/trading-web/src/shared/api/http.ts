import { DecodeError, type Decoder } from "./decode"
import {
  decodeApiError,
  networkApiError,
  normalizeApiError,
  timeoutApiError,
  ApiError,
} from "./error"
import { parseJsonLossless } from "./parse-json"

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  /** JSON 직렬화, 금액·수량은 문자열로 전달 */
  body?: unknown
  headers?: HeadersInit
  signal?: AbortSignal
  /** 제한 시간(ms), 넘으면 network 오류. 서버가 받았는지는 모르는 채 끝나므로 호출자가 «모름» 으로 다뤄야 함 */
  timeoutMs?: number
}

const ROOT_PATH = "response"

// 취소는 오류 상태로 바꾸지 않고 호출자(TanStack Query 등)에게 그대로 전달
const isAbort = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  error.name === "AbortError"

function errorFromResponse(status: number, text: string): ApiError {
  try {
    return normalizeApiError(status, text.trim() === "" ? null : parseJsonLossless(text))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    // 프록시 HTML 등 JSON 아닌 본문은 원문 그대로 정규화(rawMessage 로 노출)
    return normalizeApiError(status, text)
  }
}

type RawResult = { status: number; ok: boolean; text: string }

/** 제한 시간이 지나면 중단 신호를 보내고, 신호를 무시하는 fetch 여도 끝나도록 경주시킴 */
function raceTimeout(work: Promise<RawResult>, controller: AbortController, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(timeoutApiError())
    }, timeoutMs)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

async function fetchText(url: string, options: RequestOptions): Promise<RawResult> {
  const headers = new Headers(options.headers)
  headers.set("Accept", "application/json")
  if (options.body !== undefined) headers.set("Content-Type", "application/json")
  // 제한 시간이 있을 때만 자체 중단 제어기를 쓰고 호출자 신호는 그쪽으로 전달
  const controller = options.timeoutMs === undefined ? null : new AbortController()
  options.signal?.addEventListener("abort", () => controller?.abort())
  const work = (async (): Promise<RawResult> => {
    const response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller?.signal ?? options.signal,
    })
    // response.json() 은 double 변환이라 text 만 사용(D4)
    return { status: response.status, ok: response.ok, text: await response.text() }
  })()
  try {
    if (controller === null || options.timeoutMs === undefined) return await work
    return await raceTimeout(work, controller, options.timeoutMs)
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (isAbort(error)) throw error
    throw networkApiError()
  }
}

/** D7 API 호출 단일 경로, 취소 외 실패는 전부 ApiError(D14) */
export async function requestJson<T>(
  url: string,
  decode: Decoder<T>,
  options: RequestOptions = {}
): Promise<T> {
  const { status, ok, text } = await fetchText(url, options)
  if (!ok) throw errorFromResponse(status, text)

  try {
    // 빈 본문(204 등)은 null
    const value = text.trim() === "" ? null : parseJsonLossless(text)
    return decode(value, ROOT_PATH)
  } catch (error) {
    if (error instanceof DecodeError) throw decodeApiError(status, error)
    if (error instanceof SyntaxError) {
      throw decodeApiError(status, new DecodeError(ROOT_PATH, "JSON 본문", text))
    }
    throw error
  }
}
