import { useQueryClient } from "@tanstack/react-query"
import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

import { EXECUTION_INVALIDATION_ROOTS } from "@/shared/api/query-keys"

import {
  connectExecutionStream,
  type EventSourceLike,
  type StreamStatus,
} from "./connect-execution-stream"
import { toastContentFromData } from "./execution-toast"
import { ToastRegion } from "./toast-region"
import { useToastList } from "./use-toast-list"

const StatusContext = createContext<StreamStatus>("connecting")

const browserEventSource = (url: string): EventSourceLike => new EventSource(url)

type ExecutionStreamProviderProps = {
  children: ReactNode
  /** 시험이 EventSource 대역을 끼우는 자리 */
  createSource?: (url: string) => EventSourceLike
}

/** 체결 SSE 를 앱 수명 동안 한 번 구독: 토스트 + 주문·포지션 무효화 + 연결 상태 공유 */
export function ExecutionStreamProvider({
  children,
  createSource = browserEventSource,
}: ExecutionStreamProviderProps) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<StreamStatus>("connecting")
  const { toasts, push, dismiss } = useToastList()

  useEffect(
    () =>
      connectExecutionStream({
        createSource,
        onStatus: setStatus,
        onExecutionData: (data) => {
          push(toastContentFromData(data))
          for (const queryKey of EXECUTION_INVALIDATION_ROOTS) {
            void queryClient.invalidateQueries({ queryKey })
          }
        },
      }),
    [createSource, push, queryClient]
  )

  return (
    <StatusContext.Provider value={status}>
      {children}
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </StatusContext.Provider>
  )
}

export const useExecutionStreamStatus = (): StreamStatus => useContext(StatusContext)
