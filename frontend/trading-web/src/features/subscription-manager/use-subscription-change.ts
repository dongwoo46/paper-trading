import { useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"

import type { ToastContent } from "@/features/execution-stream/execution-toast"
import { ApiError } from "@/shared/api/error"
import { queryKeys, subscriptionInvalidationRoots } from "@/shared/api/query-keys"
import {
  changeSubscription,
  scopeKey,
  type SourceScope,
  type SubscriptionAction,
} from "@/shared/api/subscription-sources"

import { describeChange, describeFailure } from "./change-outcome"

type Notify = (toast: ToastContent) => void

const toast = (tone: ToastContent["tone"], title: string, detail: string): ToastContent => ({
  tone,
  title,
  detail,
  note: null,
})

/** 구독 변경 성공 뒤 그 소스의 목록·카탈로그와 구독 상태를 다시 받음 */
function invalidateAfterChange(queryClient: QueryClient, scope: SourceScope): void {
  for (const queryKey of subscriptionInvalidationRoots(scopeKey(scope))) {
    void queryClient.invalidateQueries({ queryKey })
  }
  void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionStatus })
}

/**
 * 구독·해지 요청. 같은 코드의 요청이 끝나기 전에는 다시 보내지 않고(같은 tick 의 연타는 상태 갱신 전이라 ref 로 막음),
 * 성공하면 그 소스의 구독 목록·카탈로그와 구독 상태를 다시 받는다. 결과는 토스트
 */
export function useSubscriptionChange(scope: SourceScope, notify: Notify) {
  const queryClient = useQueryClient()
  const inFlight = useRef(new Set<string>())
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())

  const refreshAfterSuccess = () => invalidateAfterChange(queryClient, scope)

  const run = async (action: SubscriptionAction, code: string, label: string) => {
    let status: string
    try {
      status = await changeSubscription(scope, action, code)
    } catch (error) {
      // http 계층은 취소 외 실패를 전부 ApiError 로 바꿈, 그 밖은 코드 결함이라 요청 실패 토스트로 바꾸지 않고 다시 던짐(AE21)
      if (!(error instanceof ApiError)) throw error
      notify(toast("error", describeFailure(error), label))
      return
    }
    const outcome = describeChange(action, status)
    notify(toast(outcome.ok ? "neutral" : "error", outcome.title, label))
    if (outcome.ok) refreshAfterSuccess()
  }

  const change = async (action: SubscriptionAction, code: string, label: string) => {
    if (inFlight.current.has(code)) return
    inFlight.current.add(code)
    setPending(new Set(inFlight.current))
    try {
      await run(action, code, label)
    } finally {
      inFlight.current.delete(code)
      setPending(new Set(inFlight.current))
    }
  }

  return { change, isPending: (code: string) => pending.has(code) }
}
