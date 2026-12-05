import { useToastPush } from "@/features/execution-stream/execution-stream-provider"
import { scopeKey, type SourceScope } from "@/shared/api/subscription-sources"

import { resolveKisMode } from "./kis-mode"
import { SourceControls } from "./source-controls"
import { SourcePanel } from "./source-panel"
import { useSubscriptionWorkspace } from "./subscription-workspace"
import { useKisModes } from "./use-source-data"

/** 구독 관리 탭(v3 §8-2): 소스 선택 → 같은 틀, 결과는 앱 알림 스택. 소스(KIS 는 모드)가 바뀌면 틀을 새로 시작해 검색·필터·더보기 상태가 섞이지 않음. 소스 선택·작업 상태는 탭 위(SubscriptionWorkspaceProvider)에 있음 */
export function SubscriptionManager() {
  const { source, setSource, chosenMode, setChosenMode, actions } = useSubscriptionWorkspace()
  const push = useToastPush()
  const modes = useKisModes()
  const mode = resolveKisMode(modes, chosenMode)
  const scope: SourceScope = { source, mode: source === "kis" ? mode : "" }

  return (
    <div className="flex flex-col gap-4">
      <SourceControls source={source} onSource={setSource} modes={modes} mode={mode} onMode={setChosenMode} />
      <SourcePanel key={scopeKey(scope)} scope={scope} actions={actions} notify={push} />
    </div>
  )
}
