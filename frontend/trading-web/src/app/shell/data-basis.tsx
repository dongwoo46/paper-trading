import { useIsFetching, useQueryClient } from "@tanstack/react-query"
import { RefreshCwIcon } from "lucide-react"
import { cn } from "cn"

import type { StreamStatus } from "@/features/execution-stream/connect-execution-stream"
import { useExecutionStreamStatus } from "@/features/execution-stream/execution-stream-provider"
import { Button } from "@/shared/ui/button"
import { StatusDot, type DotState } from "@/shared/ui/status-dot"

import { useLatestDataTime } from "./use-latest-data-time"

// v3 §2-4·EDGE-02: 체결 SSE 상태를 데이터 기준 점에 반영
const STREAM_VIEW: Record<StreamStatus, { text: string; dot: DotState; note?: string }> = {
  connecting: { text: "연결 중", dot: "checking" },
  open: { text: "실시간", dot: "ok" },
  reconnecting: { text: "재연결 중", dot: "warn" },
  // 끊김 뒤에도 재시도는 계속되므로(connectExecutionStream) 보조 글자를 붙임
  disconnected: { text: "끊김", dot: "error", note: "재연결 시도 중" },
}

const pad = (value: number): string => String(value).padStart(2, "0")

function formatClock(timeMs: number): string {
  const date = new Date(timeMs)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** v2 §1-9 «데이터 HH:MM:SS 기준» + 체결 수신 상태 점 + 수동 새로고침 */
export function DataBasis() {
  const queryClient = useQueryClient()
  const latest = useLatestDataTime()
  const isFetching = useIsFetching() > 0
  const stream = STREAM_VIEW[useExecutionStreamStatus()]

  return (
    <div className="flex items-center gap-2 text-sm">
      <span>{latest === null ? "데이터 -" : `데이터 ${formatClock(latest)} 기준`}</span>
      <StatusDot state={stream.dot} label="체결 수신 상태" />
      <span>{stream.text}</span>
      {stream.note !== undefined && (
        <span className="text-xs text-muted-foreground">{stream.note}</span>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="데이터 새로고침"
        aria-busy={isFetching}
        onClick={() => void queryClient.invalidateQueries()}
      >
        <RefreshCwIcon aria-hidden className={cn(isFetching && "animate-spin")} />
      </Button>
    </div>
  )
}
