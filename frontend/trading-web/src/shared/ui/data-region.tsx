import { useId, type ReactNode } from "react"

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
  onRetry: () => void
  children: ReactNode
}

function RegionBody({
  status,
  isEmpty,
  emptyMessage,
  error,
  onRetry,
  children,
}: Omit<DataRegionProps, "title">) {
  if (status === "pending") {
    return (
      <div role="status" className="flex flex-col gap-2">
        <span className="sr-only">불러오는 중</span>
        <Skeleton aria-hidden className="h-4 w-1/2" />
        <Skeleton aria-hidden className="h-4 w-3/4" />
      </div>
    )
  }
  if (status === "error") return <ErrorNotice error={error} onRetry={onRetry} />
  if (isEmpty) return <p className="text-sm text-muted-foreground">{emptyMessage}</p>
  return <>{children}</>
}

/** v2 §0-8·§6 2행 데이터 영역 4상태 틀, 어느 상태든 제목을 유지하고 본문 자리만 바뀜 */
export function DataRegion({ title, ...body }: DataRegionProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-base font-medium">
        {title}
      </h2>
      <RegionBody {...body} />
    </section>
  )
}
