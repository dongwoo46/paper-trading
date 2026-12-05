import { useState, type ComponentProps } from "react"

import type { ToastContent } from "@/features/execution-stream/execution-toast"
import type { CatalogSearch, SourceRow, SourceScope } from "@/shared/api/subscription-sources"

import { ActionsMenu, isDailyCollectSource } from "./actions-menu"
import { CatalogRegion } from "./catalog-region"
import type { CatalogRow } from "./catalog-view"
import { DailyCollectDialog, UnsubscribeDialog } from "./confirm-dialogs"
import { SubscribedRegion } from "./subscribed-region"
import { KisConnectionSummary, SubscriptionCounts } from "./subscription-summary"
import type { useCatalogActions } from "./use-catalog-actions"
import { useSourceData } from "./use-source-data"
import { useSubscriptionChange } from "./use-subscription-change"

type Actions = ReturnType<typeof useCatalogActions>

type SourcePanelProps = {
  scope: SourceScope
  actions: Actions
  notify: (toast: ToastContent) => void
}

const OUTCOME_UNKNOWN = "결과 확인 필요: 서버가 계속 수집 중일 수 있어 실패로 단정하지 않습니다."

/** 실행 중·결과 줄, 이 소스의 작업일 때만 보임 */
function ActionStatus({ actions, source }: { actions: Actions; source: SourceScope["source"] }) {
  const { running, outcome } = actions
  if (running?.source === source) {
    return <p role="status" className="text-sm">{running.kind === "sync" ? "카탈로그 동기화 중…" : "일봉 수집 중…"}</p>
  }
  if (outcome?.source !== source) return null
  return (
    <p role="status" className="text-sm">
      {outcome.state === "done" ? `일봉 수집 결과: 성공 ${outcome.success}건 · 실패 ${outcome.failed}건` : OUTCOME_UNKNOWN}
    </p>
  )
}

/** 해지·일괄 수집의 확인 단계 상태: 확인 버튼은 대화상자를 스스로 닫지 않으므로(AlertDialogAction) 닫고 요청을 보냄 */
function useConfirmSteps(
  source: SourceScope["source"],
  actions: Actions,
  unsubscribe: (row: SourceRow) => void
) {
  const [unsubscribeTarget, setUnsubscribeTarget] = useState<SourceRow | null>(null)
  const [isCollectOpen, setCollectOpen] = useState(false)

  return {
    unsubscribeTarget,
    isCollectOpen,
    askUnsubscribe: setUnsubscribeTarget,
    askCollect: () => setCollectOpen(true),
    closeUnsubscribe: () => setUnsubscribeTarget(null),
    closeCollect: () => setCollectOpen(false),
    confirmUnsubscribe: () => {
      const target = unsubscribeTarget
      setUnsubscribeTarget(null)
      if (target !== null) unsubscribe(target)
    },
    confirmCollect: () => {
      setCollectOpen(false)
      if (isDailyCollectSource(source)) void actions.collect(source)
    },
  }
}

type HeaderProps = {
  scope: SourceScope
  actions: Actions
  collectTargetCount: number | null
  onCollect: () => void
  counts: ComponentProps<typeof SubscriptionCounts>
}

/** 구독 수·KIS 연결 요약·«작업» 메뉴 줄 */
function SourceHeader({ scope, actions, collectTargetCount, onCollect, counts }: HeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <SubscriptionCounts {...counts} />
        {scope.source === "kis" && <KisConnectionSummary mode={scope.mode} />}
      </div>
      <ActionsMenu
        source={scope.source}
        busy={actions.running !== null}
        collectTargetCount={collectTargetCount}
        onSync={() => void actions.sync(scope.source)}
        onCollect={onCollect}
      />
    </div>
  )
}

/** 구독 관리 한 소스의 같은 틀(v3 §8-2): 구독 수·연결 요약·작업, 좌 카탈로그, 우 구독 중 목록, 해지·수집은 확인 단계 */
export function SourcePanel({ scope, actions, notify }: SourcePanelProps) {
  const [search, setSearch] = useState<CatalogSearch>({ query: "", market: "" })
  const { catalog, allMarkets, list } = useSourceData(scope, search)
  const changes = useSubscriptionChange(scope, notify)
  const steps = useConfirmSteps(scope.source, actions, (row) =>
    void changes.change("unsubscribe", row.code, row.name ?? row.code)
  )

  return (
    <div className="flex flex-col gap-4">
      <SourceHeader
        scope={scope}
        actions={actions}
        collectTargetCount={list.data?.length ?? null}
        onCollect={steps.askCollect}
        counts={{ list: list.data, catalog: catalog.data }}
      />
      <ActionStatus actions={actions} source={scope.source} />
      <div className="grid gap-6 md:grid-cols-2">
        <CatalogRegion
          catalog={catalog}
          list={list}
          allMarkets={allMarkets}
          search={search}
          onSearch={(query) => setSearch((current) => ({ ...current, query }))}
          onMarket={(market) => setSearch((current) => ({ ...current, market }))}
          isPending={changes.isPending}
          onSubscribe={(row: CatalogRow) => void changes.change("subscribe", row.code, row.name ?? row.code)}
        />
        <SubscribedRegion
          list={list}
          catalogRows={catalog.data?.items ?? []}
          isPending={changes.isPending}
          onUnsubscribe={steps.askUnsubscribe}
        />
      </div>
      <ConfirmSteps steps={steps} collectTargetCount={list.data?.length ?? 0} />
    </div>
  )
}

type ConfirmStepsProps = { steps: ReturnType<typeof useConfirmSteps>; collectTargetCount: number }

function ConfirmSteps({ steps, collectTargetCount }: ConfirmStepsProps) {
  return (
    <>
      <UnsubscribeDialog code={steps.unsubscribeTarget?.code ?? null} onConfirm={steps.confirmUnsubscribe} onClose={steps.closeUnsubscribe} />
      <DailyCollectDialog
        open={steps.isCollectOpen}
        targetCount={collectTargetCount}
        onConfirm={steps.confirmCollect}
        onClose={steps.closeCollect}
      />
    </>
  )
}
