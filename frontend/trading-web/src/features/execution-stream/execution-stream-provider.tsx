import { useQueryClient } from "@tanstack/react-query"
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"

import { EXECUTION_INVALIDATION_ROOTS } from "@/shared/api/query-keys"

import {
  connectExecutionStream,
  type EventSourceLike,
  type StreamStatus,
} from "./connect-execution-stream"
import { toastContentFromData, type ToastContent } from "./execution-toast"
import { ToastRegion } from "./toast-region"
import { useToastList } from "./use-toast-list"

const StatusContext = createContext<StreamStatus>("connecting")
const CountContext = createContext(0)
const PushContext = createContext<((content: ToastContent) => void) | null>(null)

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
  const [executionCount, setExecutionCount] = useState(0)
  const { toasts, push, dismiss } = useToastList()
  // 화면이 올리는 알림은 notice 종류로 찍어 체결 칸(최대 5개)을 나눠 쓰지 않게 함
  const pushNotice = useCallback((content: ToastContent) => push({ ...content, kind: "notice" }), [push])

  useEffect(
    () =>
      connectExecutionStream({
        createSource,
        onStatus: setStatus,
        onExecutionData: (data) => {
          setExecutionCount((count) => count + 1)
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
      <CountContext.Provider value={executionCount}>
        <PushContext.Provider value={pushNotice}>
          {children}
          <ToastRegion toasts={toasts} onDismiss={dismiss} />
        </PushContext.Provider>
      </CountContext.Provider>
    </StatusContext.Provider>
  )
}

export const useExecutionStreamStatus = (): StreamStatus => useContext(StatusContext)

/** 앱 전체 알림 스택에 알림을 올림, 화면마다 알림 영역을 따로 두면 같은 자리에 겹치므로 한 스택(체결 알림과 같은 곳)을 씀 */
export function useToastPush(): (content: ToastContent) => void {
  const push = useContext(PushContext)
  if (push === null) throw new Error("useToastPush must be used within an ExecutionStreamProvider")
  return push
}

/** 앱 시작 뒤 받은 체결 이벤트 수(계좌 구분 없음, RISK-07), 값이 바뀌었는지만 비교해 쓴다 */
export const useExecutionCount = (): number => useContext(CountContext)
