// devkit:test-exempt 탭 둘을 잇는 화면 껍데기, pages/collector/collector-health.test.tsx·subscription-manager.test.tsx 가 탭·두 패널을 이 화면 경로로 시험함
import { CollectorHealthPanel } from "@/features/collector-health/collector-health-panel"
import { SubscriptionManager } from "@/features/subscription-manager/subscription-manager"
import { SubscriptionWorkspaceProvider } from "@/features/subscription-manager/subscription-workspace"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs"

export const COLLECTOR_TITLE = "수집 현황·구독 관리"

/** v3 §8: 탭 «수집 현황»·«구독 관리» */
export function CollectorPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{COLLECTOR_TITLE}</h1>
      <SubscriptionWorkspaceProvider>
        <Tabs defaultValue="health">
          <TabsList>
            <TabsTrigger value="health">수집 현황</TabsTrigger>
            <TabsTrigger value="subscriptions">구독 관리</TabsTrigger>
          </TabsList>
          <TabsContent value="health">
            <CollectorHealthPanel />
          </TabsContent>
          <TabsContent value="subscriptions">
            <SubscriptionManager />
          </TabsContent>
        </Tabs>
      </SubscriptionWorkspaceProvider>
    </div>
  )
}
