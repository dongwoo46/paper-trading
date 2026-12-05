import { decodeObject, decodeSafeInteger, decodeString } from "./decode"
import { requestJson } from "./http"

export type DailyCollectProvider = "pykrx" | "yfinance"

export type DailyCollectResult = {
  symbols: number
  successSymbols: number
  failedSymbols: number
  totalRowsInserted: number
  start: string
  end: string
}

// 전체 이력 수집은 오래 걸림, 서버는 동기 응답이라 이 시간이 지나면 «결과 확인 필요» 로 다룸(끝났는지 모름)
export const DAILY_COLLECT_TIMEOUT_MS = 300_000

// CollectDailyResponse(quant-worker app.py), 필드 이름이 snake_case
type RawResult = {
  symbols: number
  success_symbols: number
  failed_symbols: number
  total_rows_inserted: number
  start: string
  end: string
}

const decodeRawResult = decodeObject<RawResult>({
  symbols: decodeSafeInteger,
  success_symbols: decodeSafeInteger,
  failed_symbols: decodeSafeInteger,
  total_rows_inserted: decodeSafeInteger,
  start: decodeString,
  end: decodeString,
})

const decodeResult = (value: unknown, path: string): DailyCollectResult => {
  const raw = decodeRawResult(value, path)
  return {
    symbols: raw.symbols,
    successSymbols: raw.success_symbols,
    failedSymbols: raw.failed_symbols,
    totalRowsInserted: raw.total_rows_inserted,
    start: raw.start,
    end: raw.end,
  }
}

/** quant-worker POST /collect/daily(프록시 /api-quant), 그 소스의 구독(enabled) 종목 전체를 서버 기본 구간으로 수집, 같은 요청을 다시 보내도 일봉은 upsert 라 누적되지 않음 */
export function collectDaily(provider: DailyCollectProvider): Promise<DailyCollectResult> {
  return requestJson("/api-quant/collect/daily", decodeResult, {
    method: "POST",
    body: { provider },
    timeoutMs: DAILY_COLLECT_TIMEOUT_MS,
  })
}
