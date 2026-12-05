import { createContext, useContext, useState, type ReactNode } from "react"

import { useToastPush } from "@/features/execution-stream/execution-stream-provider"
import type { SubscriptionSourceId } from "@/shared/api/subscription-sources"

import { useCatalogActions } from "./use-catalog-actions"

type Workspace = {
  source: SubscriptionSourceId
  setSource: (source: SubscriptionSourceId) => void
  chosenMode: string | null
  setChosenMode: (mode: string) => void
  actions: ReturnType<typeof useCatalogActions>
}

const WorkspaceContext = createContext<Workspace | null>(null)

/**
 * 구독 관리의 소스 선택과 «작업»(동기화·일봉 수집) 상태를 탭 위에 둠: 안 보이는 탭 패널은 내려가므로(Base UI Tabs)
 * 패널 안에 두면 탭을 오가는 순간 실행 중 표시·결과·고른 소스가 사라지고 같은 수집이 한 번 더 나갈 수 있음
 */
export function SubscriptionWorkspaceProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<SubscriptionSourceId>("kis")
  const [chosenMode, setChosenMode] = useState<string | null>(null)
  const actions = useCatalogActions(useToastPush())

  return (
    <WorkspaceContext.Provider value={{ source, setSource, chosenMode, setChosenMode, actions }}>
      {children}
    </WorkspaceContext.Provider>
  )
}

export function useSubscriptionWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext)
  if (workspace === null) throw new Error("useSubscriptionWorkspace must be used within a SubscriptionWorkspaceProvider")
  return workspace
}
