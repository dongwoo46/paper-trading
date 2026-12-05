import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { ACCOUNTS, AI_CANDIDATES, getStrategy, type AiCandidate, type CandidateStatus } from '@/shared/data'
import { APPROVAL_LABEL, formatChangeRate, formatKRW, formatPercent } from '@/shared/format'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AiNotice, ApprovalBadge, Region, ToneText } from '@/components/kit'
import { BacktestTab, DslTab, LoopTab, RationaleTab, VersionTab } from './research/CandidateTabs'

interface Decision {
  status: CandidateStatus
  by: string
  at: string
  comment: string
}
const FILTERS: { value: string; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'CANDIDATE', label: '후보' },
  { value: 'VALIDATING', label: '검증중' },
  { value: 'PENDING_APPROVAL', label: '승인대기' },
  { value: 'OPERATING', label: '운영중' },
  { value: 'REJECTED', label: '반려' },
]
const BLOCK_REASON: Partial<Record<CandidateStatus, string>> = {
  CANDIDATE: '후보 단계라 승인할 수 없습니다',
  VALIDATING: '검증 중이라 승인할 수 없습니다',
  OPERATING: '이미 승인되어 운영 중입니다',
  INACTIVE: '비활성 전략입니다',
  REJECTED: '반려된 후보입니다',
}

function DecisionPanel({ c, status, decision, onDecide }: { c: AiCandidate; status: CandidateStatus; decision: Decision | undefined; onDecide: (d: Decision) => void }) {
  const [comment, setComment] = useState('')
  const [confirm, setConfirm] = useState(false)
  const pending = status === 'PENDING_APPROVAL'
  const linked = c.linkedStrategyId ? getStrategy(c.linkedStrategyId) : null
  const account = linked?.accountId ? ACCOUNTS.find((a) => a.id === linked.accountId)?.name : undefined
  const result = decision ?? (c.humanDecision.state === 'PENDING' ? null : { by: c.humanDecision.by ?? '-', at: c.humanDecision.at ?? '-', comment: c.humanDecision.comment ?? '의견 없음', status })
  const decide = (s: CandidateStatus) => onDecide({ status: s, by: '사용자(본인)', at: '2026-11-13 15:30', comment: comment || '의견 없음' })

  return (
    <div className="grid gap-2 rounded-lg border border-dashed p-3">
      <span className="text-[11px] font-medium text-muted-foreground">사람(사용자) 전용 결정 영역 — AI는 이 버튼을 누를 수 없습니다</span>
      {pending ? (
        <>
          <Textarea rows={3} placeholder="의견 (여러 줄)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setConfirm(true)}>
              승인
            </Button>
            <span className="text-xs font-medium">승인하면 이 전략이 실시간 운영 대상이 됩니다</span>
            <Button size="sm" variant="outline" className="ml-auto" onClick={() => { decide('REJECTED'); toast.success('후보를 반려했습니다') }}>
              반려
            </Button>
          </div>
        </>
      ) : (
        <>
          <Textarea rows={2} disabled value={result?.comment ?? ''} placeholder="의견" readOnly />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Button size="sm" disabled>
              승인
            </Button>
            <Button size="sm" variant="outline" disabled>
              반려
            </Button>
            <span className="text-muted-foreground">{BLOCK_REASON[status] ?? ''}</span>
            <span className="ml-auto">{result ? `결정: ${APPROVAL_LABEL[result.status as string] ?? result.status} · ${result.by} · ${result.at}` : '결정 전'}</span>
          </div>
        </>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>승인 확인</DialogTitle>
            <DialogDescription>승인하면 이 전략이 실시간 운영 대상이 됩니다.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
            <dt className="text-muted-foreground">전략명</dt>
            <dd>{linked?.name ?? c.title}</dd>
            <dt className="text-muted-foreground">대상 계좌</dt>
            <dd>{account ?? '승인 시 지정'}</dd>
            <dt className="text-muted-foreground">리스크 제한</dt>
            <dd>
              {linked ? `주문당 ${formatKRW(linked.riskLimits.maxOrderAmount)} · 종목 ${formatPercent(linked.riskLimits.maxPositionWeight, 0)} · 일 ${linked.riskLimits.dailyMaxOrders}건` : '-'}
            </dd>
            <dt className="text-muted-foreground">백테스트</dt>
            <dd>
              누적 {formatChangeRate(c.backtest.totalReturn)} · MDD {formatPercent(c.backtest.mdd)} · 샤프 {c.backtest.sharpe.toFixed(2)}
            </dd>
          </dl>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              취소
            </Button>
            <Button
              onClick={() => {
                decide('OPERATING')
                setConfirm(false)
                toast.success('전략을 승인했습니다', { description: '승인자와 시각이 이력에 기록되었습니다' })
              }}
            >
              승인 확정
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function ResearchScreen() {
  const [filter, setFilter] = useState('ALL')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})

  const statusOf = (c: AiCandidate): CandidateStatus => decisions[c.id]?.status ?? c.status
  const list = useMemo(
    () => AI_CANDIDATES.filter((c) => filter === 'ALL' || (decisions[c.id]?.status ?? c.status) === filter).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [filter, decisions],
  )
  const selected = AI_CANDIDATES.find((c) => c.id === selectedId) ?? null

  return (
    <div className="grid gap-3">
      <AiNotice text="AI는 전략 후보와 근거만 제안합니다. 주문은 사람이 승인한 전략만 실행합니다." />
      <div className="grid gap-3 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Region title="후보 목록" hint={`${list.length}개`} emptyText="제안된 후보가 없습니다" loadingKind="rows" contentClassName="grid gap-2 p-2">
          <ToggleGroup variant="outline" size="sm" spacing={0} className="flex w-full flex-wrap" value={[filter]} onValueChange={(v) => v.length && setFilter(v[0])}>
            {FILTERS.map((f) => (
              <ToggleGroupItem key={f.value} value={f.value} className="flex-1 px-1.5 text-xs">
                {f.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <ul className="grid gap-2">
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setSelectedId(c.id)} className={cn('grid w-full gap-1.5 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50', c.id === selectedId && 'border-primary bg-muted/50 ring-1 ring-primary')}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium">{c.title}</span>
                    <ApprovalBadge status={statusOf(c)} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{c.createdAt}</span>
                    <span>
                      수정 {c.revisionLoop.used}/{c.revisionLoop.maxRevisions}
                    </span>
                  </div>
                  <span className="text-xs tabular-nums">
                    {c.status === 'CANDIDATE' || c.status === 'VALIDATING' ? (
                      <span className="text-muted-foreground">백테스트 결과 없음</span>
                    ) : (
                      <>
                        누적 <ToneText value={c.backtest.totalReturn}>{formatChangeRate(c.backtest.totalReturn)}</ToneText> · MDD {formatPercent(c.backtest.mdd)}
                      </>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Region>

        <Region title="후보 상세" hint={selected?.title} stateOverride="ready">
          {selected ? (
            <div className="grid gap-3">
              <Tabs defaultValue="rationale" className="gap-3">
                <TabsList>
                  <TabsTrigger value="rationale">근거·설명</TabsTrigger>
                  <TabsTrigger value="backtest">백테스트·리스크</TabsTrigger>
                  <TabsTrigger value="loop">자동 수정 루프</TabsTrigger>
                  <TabsTrigger value="dsl">전략 DSL</TabsTrigger>
                  <TabsTrigger value="versions">버전 이력</TabsTrigger>
                </TabsList>
                <TabsContent value="rationale">
                  <RationaleTab c={selected} />
                </TabsContent>
                <TabsContent value="backtest">
                  <BacktestTab c={selected} />
                </TabsContent>
                <TabsContent value="loop">
                  <LoopTab c={selected} />
                </TabsContent>
                <TabsContent value="dsl">
                  <DslTab c={selected} />
                </TabsContent>
                <TabsContent value="versions">
                  <VersionTab c={selected} />
                </TabsContent>
              </Tabs>
              <DecisionPanel key={selected.id + statusOf(selected)} c={selected} status={statusOf(selected)} decision={decisions[selected.id]} onDecide={(d) => setDecisions((m) => ({ ...m, [selected.id]: d }))} />
            </div>
          ) : (
            <p className="py-10 text-center text-muted-foreground">왼쪽에서 후보를 선택하세요</p>
          )}
        </Region>
      </div>
    </div>
  )
}
