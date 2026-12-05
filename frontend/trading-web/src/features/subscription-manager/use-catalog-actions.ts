import { useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"

import type { ToastContent } from "@/features/execution-stream/execution-toast"
import { collectDaily, type DailyCollectProvider } from "@/shared/api/daily-collect"
import { ApiError } from "@/shared/api/error"
import { subscriptionInvalidationRoots } from "@/shared/api/query-keys"
import {
  scopeKey,
  syncCatalog,
  type SubscriptionSourceId,
  type SyncCount,
} from "@/shared/api/subscription-sources"

import { describeFailure, isResultUnknown } from "./change-outcome"

type Notify = (toast: ToastContent) => void

export type RunningAction = { kind: "sync" | "collect"; source: SubscriptionSourceId }

/** 일괄 수집 결과: 건수를 받았거나(done), 끝났는지 모름(unknown, 연결 끊김·제한 시간) */
export type CollectOutcome =
  | { source: SubscriptionSourceId; state: "done"; success: number; failed: number }
  | { source: SubscriptionSourceId; state: "unknown" }

const failureToast = (error: unknown): ToastContent => ({
  tone: "error",
  title: describeFailure(error),
  detail: null,
  note: null,
})

const syncToast = (counts: readonly SyncCount[]): ToastContent => ({
  tone: "neutral",
  title: "카탈로그를 동기화했습니다",
  detail: counts.map(({ label, count }) => `${label} ${count}건`).join(" · "),
  note: null,
})

/** 한 번에 하나만 도는 작업의 실행 중 표시, 같은 tick 의 두 번째 호출은 상태 갱신 전이라 ref 로 막음 */
function useExclusiveRun() {
  const [running, setRunning] = useState<RunningAction | null>(null)
  const busy = useRef(false)

  const execute = async (action: RunningAction, task: () => Promise<void>) => {
    if (busy.current) return
    busy.current = true
    setRunning(action)
    try {
      await task()
    } finally {
      busy.current = false
      setRunning(null)
    }
  }
  return { running, execute }
}

/**
 * «작업» 메뉴의 두 작업(카탈로그 동기화·일봉 일괄 수집), 끝날 때까지 실행 중으로 보임.
 * 둘 다 서버가 같은 결과를 다시 만드는 작업(upsert)이라 멱등키 대상이 아님
 */
export function useCatalogActions(notify: Notify) {
  const queryClient = useQueryClient()
  const { running, execute } = useExclusiveRun()
  const [outcome, setOutcome] = useState<CollectOutcome | null>(null)

  const sync = (source: SubscriptionSourceId) =>
    execute({ kind: "sync", source }, async () => {
      let counts: SyncCount[]
      try {
        counts = await syncCatalog(source)
      } catch (error) {
        // ApiError 가 아닌 오류는 코드 결함이라 요청 실패 토스트로 바꾸지 않고 다시 던짐(AE21), 실행 중 표시는 execute 의 finally 가 풀음
        if (!(error instanceof ApiError)) throw error
        notify(failureToast(error))
        return
      }
      notify(syncToast(counts))
      void queryClient.invalidateQueries({ queryKey: subscriptionInvalidationRoots(scopeKey({ source, mode: "" }))[1] })
    })

  const collect = (source: DailyCollectProvider) =>
    execute({ kind: "collect", source }, async () => {
      setOutcome(null)
      try {
        const result = await collectDaily(source)
        setOutcome({ source, state: "done", success: result.successSymbols, failed: result.failedSymbols })
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        // 연결이 끊기거나 제한 시간·게이트웨이 시간 초과면 서버는 계속 돌 수 있어 실패로 단정하지 않음
        if (isResultUnknown(error)) setOutcome({ source, state: "unknown" })
        else notify(failureToast(error))
      }
    })

  return { running, outcome, sync, collect }
}
