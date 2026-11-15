import type { SourceRow } from "@/shared/api/subscription-sources"

/** v3 §8-2 카탈로그는 20건씩 더보기 */
export const PAGE_SIZE = 20

export type SubscribedFilter = "all" | "subscribed" | "unsubscribed"

export type CatalogRow = SourceRow & { isSubscribed: boolean }

/** 항목이 구독 여부를 알려 주면 그 값, 아니면(KIS 카탈로그) 구독 중 목록의 코드로 정함 */
export const withSubscribedState = (rows: readonly SourceRow[], subscribedCodes: ReadonlySet<string>): CatalogRow[] =>
  rows.map((row) => ({ ...row, isSubscribed: row.subscribed ?? subscribedCodes.has(row.code) }))

/** 시장 선택지: 불러온 항목에 나온 시장 + 지금 고른 시장(결과에 없어도 남겨 선택 칸이 실제 필터와 어긋나지 않게), 중복 없이 이름순 */
export const marketOptions = (rows: readonly SourceRow[], selected: string): string[] =>
  [...new Set([...rows.flatMap((row) => (row.market === null ? [] : [row.market])), ...(selected === "" ? [] : [selected])])].sort()

/** 구독 상태 필터만 화면에서 거름(시장·검색어는 서버가 500건으로 자르기 전에 거름) */
export const filterRows = (rows: readonly CatalogRow[], status: SubscribedFilter): CatalogRow[] =>
  status === "all" ? [...rows] : rows.filter((row) => row.isSubscribed === (status === "subscribed"))

/** 앞에서부터 limit 건, 전체보다 많이 달라고 해도 전체까지만 */
export const visibleRows = <T>(rows: readonly T[], limit: number): T[] => rows.slice(0, limit)
