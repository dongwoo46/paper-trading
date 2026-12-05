import { useId } from "react"

import type { Position } from "@/shared/api/positions"
import { decimalTone, formatWon } from "@/shared/lib/decimal"
import { formatWonSigned } from "@/shared/lib/money"
import { Badge } from "@/shared/ui/badge"
import { KpiItem } from "@/shared/ui/kpi-item"
import { ToneText } from "@/shared/ui/tone-text"

type PositionDetailProps = { position: Position; name: string | undefined }

/** 포지션 상세(v2 §3-9): 선택 행의 평가금액·미실현 손익. 매입금액·종목 실현 손익·52주 위치(v3 §11 API 대기)·전략 자동 체결 비중(3단계)은 없음 */
export function PositionDetail({ position, name }: PositionDetailProps) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-base font-medium">
        포지션 상세
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        {name !== undefined && <span className="font-medium">{name}</span>}
        <span className="text-muted-foreground tabular-nums">{position.ticker}</span>
        <Badge variant="secondary">{position.marketType}</Badge>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <KpiItem label="평가금액" value={formatWon(position.evaluationAmount)} />
        <KpiItem
          label="미실현 손익"
          value={<ToneText tone={decimalTone(position.unrealizedPnl)}>{formatWonSigned(position.unrealizedPnl)}</ToneText>}
        />
      </div>
    </section>
  )
}
