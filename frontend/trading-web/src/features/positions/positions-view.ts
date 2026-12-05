import type { MarketType } from "@/shared/api/market-type"
import type { Position } from "@/shared/api/positions"
import { compareDecimal, type DecimalString } from "@/shared/lib/decimal"

export type SortKey =
  | "ticker"
  | "marketType"
  | "quantity"
  | "lockedQuantity"
  | "avgBuyPrice"
  | "currentPrice"
  | "evaluationAmount"
  | "unrealizedPnl"
  | "returnRate"

export type SortDirection = "asc" | "desc"
export type PositionSort = { key: SortKey; direction: SortDirection }

/** v2 §3-6: 기본 평가금액 내림차순 */
export const DEFAULT_SORT: PositionSort = { key: "evaluationAmount", direction: "desc" }

/** 같은 열을 다시 누르면 방향 전환, 다른 열은 그 열의 오름차순 */
export function nextSort(current: PositionSort, key: SortKey): PositionSort {
  if (current.key !== key) return { key, direction: "asc" }
  return { key, direction: current.direction === "asc" ? "desc" : "asc" }
}

const TEXT_KEYS: readonly SortKey[] = ["ticker", "marketType"]

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** 값이 없는 행은 방향과 무관하게 맨 아래, 둘 다 없으면 같음 */
function compareNullable(a: DecimalString | null, b: DecimalString | null, direction: SortDirection): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  const order = compareDecimal(a, b)
  return direction === "asc" ? order : -order
}

function compareBy(a: Position, b: Position, { key, direction }: PositionSort): number {
  if (TEXT_KEYS.includes(key)) {
    const order = byText(String(a[key]), String(b[key]))
    return direction === "asc" ? order : -order
  }
  return compareNullable(a[key as "quantity"], b[key as "quantity"], direction)
}

/** 원본은 그대로 두고 정렬한 사본을 돌려줌, 같으면 종목 코드 순(소수는 문자열 비교로 정확히) */
export function sortPositions(positions: readonly Position[], sort: PositionSort): Position[] {
  return [...positions].sort((a, b) => compareBy(a, b, sort) || byText(a.ticker, b.ticker))
}

export type PositionFilter = { text: string; market: MarketType | "ALL" }

/** 종목명(알면)·코드의 일부와 대소문자 구분 없이 맞추고 시장 선택과 함께 적용 */
export function filterPositions(
  positions: readonly Position[],
  names: ReadonlyMap<string, string>,
  { text, market }: PositionFilter
): Position[] {
  const needle = text.trim().toLowerCase()
  const matchesText = (position: Position) =>
    needle === "" ||
    position.ticker.toLowerCase().includes(needle) ||
    (names.get(position.ticker) ?? "").toLowerCase().includes(needle)
  return positions.filter(
    (position) => (market === "ALL" || position.marketType === market) && matchesText(position)
  )
}
