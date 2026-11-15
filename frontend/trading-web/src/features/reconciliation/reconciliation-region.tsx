import { usePositions } from "@/features/positions/use-positions"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { DataRegion } from "@/shared/ui/data-region"

import { buildReconciliationRows } from "./reconciliation-rows"
import { ReconciliationResult } from "./reconciliation-result"
import { useReconciliation } from "./use-reconciliation"

// RULE-12: 화면은 고치지 않음
const FIXED_NOTICE = "불일치는 자동으로 고치지 않습니다. 원인을 확인한 뒤 처리하세요."
const STALE_NOTICE = "대사 중 체결 발생, 다시 대사 필요"
const IDLE_MESSAGE = "지금 대사를 누르면 KIS 잔고와 비교합니다"

type RunControlProps = { isRunning: boolean; hasFailed: boolean; onRun: () => void }

function RunControl({ isRunning, hasFailed, onRun }: RunControlProps) {
  return (
    <div className="flex items-center gap-2">
      {hasFailed && <Badge variant="destructive">실패</Badge>}
      <Button type="button" size="sm" disabled={isRunning} onClick={onRun}>
        {isRunning ? "대사 중…" : "지금 대사"}
      </Button>
    </div>
  )
}

/** 원장 대사 영역(v3 §5-5, DEC-04 축소판, KIS 모의 계좌만): KIS 잔고 응답의 불일치 목록 표시, 요청은 GET 한 건뿐 */
export function ReconciliationRegion({ accountId }: { accountId: number }) {
  const { query, run, hasExecutionSinceRun } = useReconciliation(accountId)
  const localPositions = usePositions().data
  const failed = !query.isFetching && query.isError
  const status = query.isFetching ? "pending" : failed ? "error" : "success"

  return (
    <DataRegion
      title="원장 대사"
      status={status}
      emptyMessage=""
      error={query.error}
      onRetry={run}
      note={FIXED_NOTICE}
      actions={<RunControl isRunning={query.isFetching} hasFailed={failed} onRun={run} />}
    >
      {query.data === undefined ? (
        <p className="text-sm text-muted-foreground">{IDLE_MESSAGE}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {hasExecutionSinceRun && (
            <p role="status" className="text-sm font-medium">
              {STALE_NOTICE}
            </p>
          )}
          <ReconciliationResult
            asOf={query.data.asOf}
            rows={buildReconciliationRows(query.data.reconciliation, query.data.positions, localPositions)}
          />
        </div>
      )}
    </DataRegion>
  )
}
