import { useQuery } from "@tanstack/react-query"

import { queryKeys } from "@/shared/api/query-keys"
import { fetchKrSymbols, fetchOverseasSymbols } from "@/shared/api/symbols"

export type SymbolScope = "kr" | "overseas"

const FETCHERS = { kr: fetchKrSymbols, overseas: fetchOverseasSymbols } as const

/** 종목 목록(서버 목록 앞부분), 검색어는 서버에 보내 좁힘. 글자를 칠 때는 이전 목록을 유지하고 국내·해외를 바꿀 때는 비움 */
export function useSymbolList(scope: SymbolScope, query: string) {
  const trimmed = query.trim()

  return useQuery({
    queryKey: queryKeys.symbols(scope, trimmed),
    queryFn: ({ signal }) => FETCHERS[scope](trimmed, signal),
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === scope ? previous : undefined),
  })
}
