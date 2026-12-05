import { useQuery } from "@tanstack/react-query"

import { fetchSubscriptionStatus } from "@/shared/api/connection-status"
import { queryKeys } from "@/shared/api/query-keys"
import {
  fetchCatalog,
  fetchSubscribed,
  scopeKey,
  type CatalogSearch,
  type SourceScope,
} from "@/shared/api/subscription-sources"

/**
 * 소스 하나의 카탈로그(검색어·시장별)와 구독 중 목록, 키에 소스(KIS 는 모드)가 들어가 소스 전환 중 옛 응답이 새 화면을 덮지 못함.
 * 시장을 고른 동안에도 시장 선택지를 뽑을 «시장 필터 없는» 결과(allMarkets)를 따로 받음(같은 검색어의 전체 결과라 시장을 고르지 않았으면 catalog 와 같은 요청)
 */
export function useSourceData(scope: SourceScope, search: CatalogSearch) {
  const key = scopeKey(scope)
  const catalog = useQuery({
    queryKey: queryKeys.subscriptionCatalog(key, search.query, search.market),
    queryFn: ({ signal }) => fetchCatalog(scope, search, signal),
  })
  const allMarkets = useQuery({
    queryKey: queryKeys.subscriptionCatalog(key, search.query, ""),
    queryFn: ({ signal }) => fetchCatalog(scope, { query: search.query, market: "" }, signal),
    enabled: search.market !== "",
  })
  const list = useQuery({
    queryKey: queryKeys.subscriptionList(key),
    queryFn: ({ signal }) => fetchSubscribed(scope, signal),
  })
  return { catalog, allMarkets: search.market === "" ? catalog : allMarkets, list }
}

/** KIS 모드 선택지, 구독 상태(내비 점·수집 현황과 같은 키라 요청 공유)가 알려 주는 모드 */
export function useKisModes(): string[] {
  const status = useQuery({
    queryKey: queryKeys.subscriptionStatus,
    queryFn: ({ signal }) => fetchSubscriptionStatus(signal),
  })
  return (status.data?.modes ?? []).map((item) => item.mode)
}
