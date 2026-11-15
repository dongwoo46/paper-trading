import { EquityChartRegion } from "@/features/equity-chart/equity-chart-region"
import { ConnectionSummaryRegion } from "@/features/home-summary/connection-summary-region"
import { HomeKpiRegion } from "@/features/home-summary/home-kpi-region"
import { SelectedAccountGate } from "@/features/selected-account/selected-account-gate"

export const HOME_TITLE = "홈"

/** v3 §4: 핵심 지표(B) · 연동·수집 상태(C) · 자산 추이(E). 시장 지수·최근 체결·알림과 손익·비중 지표는 API 대기 */
export function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{HOME_TITLE}</h1>
      <SelectedAccountGate>
        {() => (
          <>
            <HomeKpiRegion />
            <ConnectionSummaryRegion />
            <EquityChartRegion />
          </>
        )}
      </SelectedAccountGate>
    </div>
  )
}
