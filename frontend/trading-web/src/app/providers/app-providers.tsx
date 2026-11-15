import { QueryClientProvider, type QueryClient } from "@tanstack/react-query"
import type { ReactNode } from "react"

import {
  ExecutionStreamProvider,
} from "@/features/execution-stream/execution-stream-provider"
import type { EventSourceLike } from "@/features/execution-stream/connect-execution-stream"
import { SelectedAccountProvider } from "@/features/selected-account/selected-account-provider"

type AppProvidersProps = {
  queryClient: QueryClient
  /** 시험이 EventSource 대역을 끼우는 자리, 없으면 브라우저 EventSource */
  createSource?: (url: string) => EventSourceLike
  children: ReactNode
}

/** 서버 상태·선택 계좌·체결 SSE, 테마와 라우터는 바깥에서 */
export function AppProviders({ queryClient, createSource, children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <SelectedAccountProvider>
        <ExecutionStreamProvider createSource={createSource}>
          {children}
        </ExecutionStreamProvider>
      </SelectedAccountProvider>
    </QueryClientProvider>
  )
}
