import { useQueries } from "@tanstack/react-query"

import { queryKeys } from "@/shared/api/query-keys"
import type { Position } from "@/shared/api/positions"
import { fetchKrSymbols } from "@/shared/api/symbols"

// 종목명 출처 /api/symbols/kr 는 국내(KOSPI·KOSDAQ)만 있음, 해외는 코드만 보임
const KR_MARKETS: readonly string[] = ["KOSPI", "KOSDAQ"]

/** 포지션 종목 코드 → 종목명, 국내 종목만 코드별로 조회(검색은 부분 일치라 코드가 같은 항목을 고름). 조회가 실패하면 이름 없이 코드만 보임(보조 정보라 영역 오류로 만들지 않음) */
export function usePositionNames(positions: readonly Position[] | undefined): ReadonlyMap<string, string> {
  const tickers = [
    ...new Set((positions ?? []).filter((p) => KR_MARKETS.includes(p.marketType)).map((p) => p.ticker)),
  ]

  return useQueries({
    queries: tickers.map((ticker) => ({
      queryKey: queryKeys.symbols("kr", ticker),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchKrSymbols(ticker, signal),
    })),
    combine: (results) =>
      new Map(
        results.flatMap((result, index) => {
          const name = result.data?.find((entry) => entry.ticker === tickers[index])?.name
          return name === undefined ? [] : [[tickers[index], name] as const]
        })
      ),
  })
}
