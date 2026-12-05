import { LoaderCircle } from 'lucide-react'
import { getStrategy, strategyDslJson, type AiCandidate, type Revision } from '@/shared/data'
import { formatChangeRate, formatPercent, formatRatio } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { DataTable, KpiCard, type Column } from '@/components/kit'

const RESULT = { IMPROVED: '개선', NO_CHANGE: '변화 없음', REVERTED: '되돌림' } as const
const RESULT_STYLE = { IMPROVED: 'border-chart-4/50 bg-chart-4/15', NO_CHANGE: 'text-muted-foreground', REVERTED: 'border-warn/50 bg-warn/15' } as const

export function RationaleTab({ c }: { c: AiCandidate }) {
  return (
    <div className="grid gap-3">
      <p className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 leading-relaxed">{c.rationale}</p>
      {c.evidence.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-muted-foreground">근거 없는 전략은 제안되지 않습니다</p>
      ) : (
        <DataTable
          columns={[
            { key: 'kind', header: '유형', cell: (e) => <Badge variant="outline">{e.kind}</Badge> },
            { key: 'title', header: '제목', cell: (e) => <span className="whitespace-normal">{e.title}</span> },
            { key: 'date', header: '일자', cell: (e) => e.date },
            { key: 'rel', header: '관련도(%)', align: 'right', cell: (e) => formatPercent(e.relevance, 0) },
          ]}
          rows={c.evidence}
          rowKey={(e) => e.title}
        />
      )}
    </div>
  )
}

export function BacktestTab({ c }: { c: AiCandidate }) {
  if (c.status === 'CANDIDATE') return <p className="py-8 text-center text-muted-foreground">검증 대기 — 백테스트 결과 없음</p>
  if (c.status === 'VALIDATING') {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" />
        검증 진행 중
      </div>
    )
  }
  const b = c.backtest
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="기간" value={<span className="text-xs">{b.period}</span>} />
        <KpiCard label="누적수익률" value={formatChangeRate(b.totalReturn)} valueTone={b.totalReturn} />
        <KpiCard label="baseline 수익률" value={formatChangeRate(b.baselineReturn)} valueTone={b.baselineReturn} />
        <KpiCard label="MDD" value={formatPercent(b.mdd)} />
        <KpiCard label="샤프" value={formatRatio(b.sharpe)} />
        <KpiCard label="승률" value={formatPercent(b.winRate)} />
        <KpiCard label="손익비" value={formatRatio(b.payoffRatio)} />
        <KpiCard label="회전율" value={formatPercent(b.turnover, 0)} sub={`baseline 대비 초과수익 ${formatChangeRate(b.totalReturn - b.baselineReturn)}`} subTone={b.totalReturn - b.baselineReturn} />
      </div>
      <div>
        <span className="text-xs font-medium">리스크 요약</span>
        <ul className="mt-1 list-disc pl-5 text-xs leading-relaxed text-muted-foreground">
          {c.riskSummary.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const revisionColumns: Column<Revision>[] = [
  { key: 'no', header: '회차', align: 'center', cell: (r) => r.no },
  { key: 'at', header: '시각', cell: (r) => r.at.replace('T', ' ') },
  { key: 'change', header: '변경 내용', cell: (r) => <span className="whitespace-normal">{r.change}</span> },
  { key: 'reason', header: '변경 이유', cell: (r) => <span className="whitespace-normal">{r.reason}</span> },
  { key: 'sharpe', header: '샤프 전→후', align: 'right', cell: (r) => `${formatRatio(r.sharpeBefore)} → ${formatRatio(r.sharpeAfter)}` },
  {
    key: 'result',
    header: '결과',
    align: 'center',
    cell: (r) => (
      <Badge variant="outline" className={RESULT_STYLE[r.result]}>
        {RESULT[r.result]}
      </Badge>
    ),
  },
]

export function LoopTab({ c }: { c: AiCandidate }) {
  const l = c.revisionLoop
  return (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        <span className="text-xs font-medium">
          수정 {l.used} / 최대 {l.maxRevisions}회, 변경 범위 ±{l.maxParamChangePct}% 이내
        </span>
        <Progress value={(l.used / l.maxRevisions) * 100} />
      </div>
      {l.revisions.length === 0 ? <p className="text-xs text-muted-foreground">수정 이력이 없습니다</p> : <DataTable columns={revisionColumns} rows={l.revisions} rowKey={(r) => String(r.no)} />}
      {l.used >= l.maxRevisions && <p className="text-xs font-medium text-warn">수정 횟수 한도 도달 — 루프 종료</p>}
    </div>
  )
}

export function DslTab({ c }: { c: AiCandidate }) {
  if (!c.linkedStrategyId) return <p className="py-8 text-center text-muted-foreground">DSL 없음(반려됨)</p>
  return <pre className="max-h-80 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs leading-relaxed">{strategyDslJson(getStrategy(c.linkedStrategyId))}</pre>
}

export function VersionTab({ c }: { c: AiCandidate }) {
  return (
    <ol className="grid gap-3 border-l pl-4">
      {[...c.versions]
        .sort((a, b) => (a.at < b.at ? 1 : -1))
        .map((v) => (
          <li key={v.version + v.at} className="relative grid gap-0.5 text-xs">
            <span className="absolute top-1 -left-[21px] size-2.5 rounded-full border-2 border-background bg-primary" />
            <span className="font-medium">
              v{v.version} · {v.by}
            </span>
            <span className="text-muted-foreground tabular-nums">{v.at.replace('T', ' ')}</span>
            <span>{v.note}</span>
          </li>
        ))}
    </ol>
  )
}

