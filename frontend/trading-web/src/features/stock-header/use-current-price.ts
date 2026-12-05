import { useQuery } from "@tanstack/react-query"

import { fetchCurrentPrice } from "@/shared/api/market-price"
import { queryKeys } from "@/shared/api/query-keys"

/** 종목 현재가(수집 중인 종목만), 데이터가 null 이면 시세 없음(EDGE-06). 종목이 정해지기 전에는 요청하지 않음 */
export function useCurrentPrice(ticker: string | null) {
  return useQuery({
    queryKey: queryKeys.currentPrice(ticker ?? ""),
    queryFn: ({ signal }) => fetchCurrentPrice(ticker ?? "", signal),
    enabled: ticker !== null,
  })
}
