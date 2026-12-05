import { EquityChartRegion } from "@/features/equity-chart/equity-chart-region"
import { PortfolioSummaryRegion } from "@/features/portfolio-summary/portfolio-summary-region"
import { SelectedAccountGate } from "@/features/selected-account/selected-account-gate"
import { TaxSummaryPanel } from "@/features/tax-summary/tax-summary-panel"
import { useTaxYearSelection } from "@/features/tax-summary/use-tax-year-selection"
import type { SelectableAccount } from "@/shared/api/accounts"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs"

export const PERFORMANCE_TITLE = "포트폴리오·성과"

/** 연도 선택은 탭 패널(숨기면 언마운트됨) 밖인 여기서 들고 있어 탭을 오가도 고른 연도가 남음 */
function PerformanceTabs({ account }: { account: SelectableAccount }) {
  const taxYear = useTaxYearSelection()

  return (
    <Tabs defaultValue="portfolio">
      <TabsList>
        <TabsTrigger value="portfolio">포트폴리오</TabsTrigger>
        <TabsTrigger value="tax">세금 요약</TabsTrigger>
      </TabsList>
      <TabsContent value="portfolio" className="flex flex-col gap-6">
        <PortfolioSummaryRegion />
        <EquityChartRegion />
      </TabsContent>
      <TabsContent value="tax">
        <TaxSummaryPanel account={account} selection={taxYear} />
      </TabsContent>
    </Tabs>
  )
}

/** v3 §9: 탭 «포트폴리오»(요약 KPI·자산 추이)·«세금 요약». 기간 수익률·섹터·기여도·위험 지표·총 손익은 API 대기 */
export function PerformancePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{PERFORMANCE_TITLE}</h1>
      <SelectedAccountGate>{(account) => <PerformanceTabs account={account} />}</SelectedAccountGate>
    </div>
  )
}
