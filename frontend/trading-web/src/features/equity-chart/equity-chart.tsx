import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import { formatWon } from "@/shared/lib/decimal"
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/chart"

import { equityAxis, type EquityPoint } from "./equity-series"

const CHART_CONFIG: ChartConfig = { total: { label: "총자산", color: "var(--chart-1)" } }

const isEquityPoint = (value: unknown): value is EquityPoint =>
  typeof value === "object" &&
  value !== null &&
  "date" in value &&
  typeof value.date === "string" &&
  "totalAssetValue" in value &&
  typeof value.totalAssetValue === "string"

type TooltipProps = {
  active?: boolean
  payload?: readonly { payload?: unknown }[]
}

/** 툴팁: 날짜와 총자산을 점이 들고 온 서버 원문 문자열로(좌표 Number 로 값을 만들지 않음) */
export function EquityTooltip({ active, payload }: TooltipProps) {
  const point = active ? payload?.[0]?.payload : undefined
  if (!isEquityPoint(point)) return null
  return (
    <div className="rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="font-medium">{point.date}</p>
      <p className="tabular-nums">{`총자산 ${formatWon(point.totalAssetValue)}`}</p>
    </div>
  )
}

const describeSeries = (points: readonly EquityPoint[]): string =>
  `자산 추이 그래프, ${points[0].date}부터 ${points[points.length - 1].date}까지 총자산 ${points.length}개 값`

/** 자산 추이 곡선(DEC-03): 좌표만 Number 이고 X·Y 축 라벨과 툴팁은 서버 원문. Y 축 눈금은 최저·최고 두 값. points 는 1개 이상 */
export function EquityChart({ points }: { points: readonly EquityPoint[] }) {
  const axis = equityAxis(points)

  return (
    <div role="img" aria-label={describeSeries(points)}>
      <ChartContainer config={CHART_CONFIG} className="aspect-auto h-64 w-full">
        <LineChart data={[...points]} accessibilityLayer={false} margin={{ left: 8, right: 16, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis
            width={110}
            tickLine={false}
            axisLine={false}
            ticks={axis.ticks}
            domain={["dataMin", "dataMax"]}
            tickFormatter={(coordinate: number) => formatWon(axis.valueAt.get(coordinate))}
          />
          <ChartTooltip content={<EquityTooltip />} />
          <Line
            dataKey="coordinate"
            type="monotone"
            stroke="var(--color-total)"
            strokeWidth={2}
            dot={points.length === 1}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>
    </div>
  )
}
