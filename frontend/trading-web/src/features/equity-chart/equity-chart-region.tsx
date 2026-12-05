import { useMemo } from "react"

import { NO_DAILY_BALANCE_MESSAGE } from "@/features/daily-balance/balance-basis-line"
import { useDailyBalances } from "@/features/daily-balance/use-daily-balances"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"

import { EquityChart } from "./equity-chart"
import { buildEquitySeries } from "./equity-series"

/** 자산 추이 영역(v3 §4 E·§9-1 B): 홈과 포트폴리오가 같이 씀. KOSPI 비교선은 API 가 없어 부분 경고 줄만 둠 */
export function EquityChartRegion() {
  const query = useDailyBalances()
  const points = useMemo(() => buildEquitySeries(query.data ?? []), [query.data])

  return (
    <DataRegion
      title="자산 추이"
      status={query.status}
      isEmpty={points.length === 0}
      emptyMessage={NO_DAILY_BALANCE_MESSAGE}
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          벤치마크(KOSPI) 데이터가 없어 포트폴리오 선만 표시합니다
        </p>
        <EquityChart points={points} />
      </div>
    </DataRegion>
  )
}
