import { sortDailyBalancesAscending, type DailyBalance } from "@/shared/api/daily-balances"
import { compareDecimal, type DecimalString } from "@/shared/lib/decimal"
import { toChartCoordinate } from "@/shared/lib/chart-coordinate"

/** 차트 점 하나: 좌표(Number)는 그리기 전용, 라벨·툴팁은 원문 문자열(DEC-03) */
export type EquityPoint = {
  date: string
  totalAssetValue: DecimalString
  coordinate: number
}

/** 일별 잔고 → 기준일 오름차순 점, 좌표는 좌표 변환 함수 한 곳에서만 */
export const buildEquitySeries = (rows: readonly DailyBalance[]): EquityPoint[] =>
  sortDailyBalancesAscending(rows).map((row) => ({
    date: row.businessDate,
    totalAssetValue: row.totalAssetValue,
    coordinate: toChartCoordinate(row.totalAssetValue),
  }))

export type EquityAxis = {
  /** Y 축 눈금: 최저·최고(같으면 하나) */
  ticks: number[]
  /** 눈금 좌표 → 그 점의 서버 원문 문자열(축 라벨이 반올림되지 않게) */
  valueAt: ReadonlyMap<number, DecimalString>
}

/** 최저·최고는 10진 문자열 비교로 고름(좌표 근사와 무관) */
export function equityAxis(points: readonly EquityPoint[]): EquityAxis {
  const valueAt = new Map<number, DecimalString>()
  if (points.length === 0) return { ticks: [], valueAt }
  let lowest = points[0]
  let highest = points[0]
  for (const point of points) {
    if (compareDecimal(point.totalAssetValue, lowest.totalAssetValue) < 0) lowest = point
    if (compareDecimal(point.totalAssetValue, highest.totalAssetValue) > 0) highest = point
  }
  valueAt.set(lowest.coordinate, lowest.totalAssetValue)
  valueAt.set(highest.coordinate, highest.totalAssetValue)
  return { ticks: [...valueAt.keys()], valueAt }
}
