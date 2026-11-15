import { useId, type ReactNode } from "react"

import { formatLocalDateTime } from "@/shared/lib/datetime"
import { ErrorNotice } from "@/shared/ui/error-notice"
import { Skeleton } from "@/shared/ui/skeleton"

export type DataRegionProps = {
  title: string
  status: "pending" | "error" | "success"
  /** success 이면서 보일 항목이 없음 */
  isEmpty?: boolean
  /** 빈 상태 문구는 화면이 정함(v3 영역별 문구) */
  emptyMessage: string
  error?: unknown
  /** 화면 명세가 정한 오류 문구(예: 브로커 «연동 상태를 불러오지 못했습니다»), 없으면 서버·공용 사용자 문구 */
  errorMessage?: string
  /** 갱신이 실패했지만 앞서 받아 둔 데이터가 있을 때 그 데이터를 받은 시각(ms), 있으면 표를 남기고 위에 오류 줄을 보임(v2 §0-8·v3 §0-3). 첫 요청 실패(받아 둔 데이터 없음)에는 주지 않음 */
  staleSince?: number
  onRetry: () => void
  /** 제목 옆 작업(예: 영역 단위 «지금 대사»), 상태와 무관하게 유지 */
  actions?: ReactNode
  /** 제목 아래 고정 보조 문구, 상태와 무관하게 유지 */
  note?: string
  children: ReactNode
}

/** 쿼리 결과 → staleSince(받아 둔 데이터가 있을 때만 그 시각) */
export const staleSinceOf = (query: { data: unknown; dataUpdatedAt: number }): number | undefined =>
  query.data === undefined ? undefined : query.dataUpdatedAt

function StaleNotice({
  error,
  errorMessage,
  staleSince,
  onRetry,
}: Pick<DataRegionProps, "error" | "errorMessage" | "staleSince" | "onRetry">) {
  return (
    <div className="flex flex-col gap-1">
      <ErrorNotice error={error} message={errorMessage} onRetry={onRetry} />
      <p className="text-sm text-muted-foreground">
        마지막 갱신 {formatLocalDateTime(new Date(staleSince ?? 0).toISOString())} 기준
      </p>
    </div>
  )
}

/** 제목 없이 본문 4상태만(검색칸처럼 제목·입력을 따로 두는 영역용) */
export function RegionBody({
  status,
  isEmpty,
  emptyMessage,
  error,
  errorMessage,
  staleSince,
  onRetry,
  children,
}: Omit<DataRegionProps, "title" | "actions" | "note">) {
  if (status === "pending") {
    return (
      <div role="status" className="flex flex-col gap-2">
        <span className="sr-only">불러오는 중</span>
        <Skeleton aria-hidden className="h-4 w-1/2" />
        <Skeleton aria-hidden className="h-4 w-3/4" />
      </div>
    )
  }
  const isStale = status === "error" && staleSince !== undefined
  if (status === "error" && !isStale) return <ErrorNotice error={error} message={errorMessage} onRetry={onRetry} />
  return (
    <>
      {isStale && <StaleNotice error={error} errorMessage={errorMessage} staleSince={staleSince} onRetry={onRetry} />}
      {isEmpty ? <p className="text-sm text-muted-foreground">{emptyMessage}</p> : children}
    </>
  )
}

/** v2 §0-8·§6 2행 데이터 영역 4상태 틀, 어느 상태든 제목(과 제목 옆 작업·아래 보조 문구)을 유지하고 본문 자리만 바뀜 */
export function DataRegion({ title, actions, note, ...body }: DataRegionProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-base font-medium">
          {title}
        </h2>
        {actions}
      </div>
      {note !== undefined && <p className="text-sm text-muted-foreground">{note}</p>}
      <RegionBody {...body} />
    </section>
  )
}
