import { useState } from 'react'
import { Copy, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { ACCOUNTS, strategyDslJson, STRATEGIES, type Strategy } from '@/shared/data'
import { APPROVAL_LABEL, CREATOR_LABEL, ENGINE_LABEL, formatKRW, formatPercent } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApprovalBadge, DataTable, EngineBadge, OrderableBadge, Region, type Column } from '@/components/kit'
import { KIND_LABEL, notOrderableReason, type StrategyOverride } from './model'

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="text-xs font-medium">{children}</span>
    </div>
  )
}

const ruleText = (r: { rule: string; params: Record<string, number | string> }) => `${r.rule} ${JSON.stringify(r.params)}`

function DslTab({ s }: { s: Strategy }) {
  const [open, setOpen] = useState(true)
  const json = strategyDslJson(s)
  const d = s.dsl
  return (
    <div className="grid gap-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        <dt className="text-muted-foreground">진입 조건</dt>
        <dd>{d.entry ? ruleText(d.entry) : '없음 (청산 전용)'}</dd>
        <dt className="text-muted-foreground">청산 조건</dt>
        <dd>{d.exit.map(ruleText).join(' / ')}</dd>
        <dt className="text-muted-foreground">포지션 크기</dt>
        <dd>
          {d.positionSize.mode} {d.positionSize.mode === 'FIXED_AMOUNT' ? formatKRW(d.positionSize.value) : formatPercent(d.positionSize.value)}
        </dd>
        <dt className="text-muted-foreground">보유 기간</dt>
        <dd>최대 {d.holdingPeriod.maxDays}일</dd>
        <dt className="text-muted-foreground">리스크 제한</dt>
        <dd>
          주문당 {formatKRW(d.riskLimits.maxOrderAmount)} · 종목 {formatPercent(d.riskLimits.maxPositionWeight, 0)} · 일 {d.riskLimits.dailyMaxOrders}건 · 손실 한도 {formatPercent(d.riskLimits.maxLossRate, 0)}
        </dd>
      </dl>
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="mb-1.5 flex justify-end gap-1.5">
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(json)
              toast.success('DSL을 복사했습니다')
            }}
          >
            <Copy />
            복사
          </Button>
          <CollapsibleTrigger render={<Button size="xs" variant="outline" />}>{open ? '접기' : '펼치기'}</CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <pre className="max-h-72 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs leading-relaxed">{json}</pre>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

const versionColumns: Column<Strategy>[] = [
  { key: 'v', header: '버전', align: 'center', cell: (s) => `v${s.version}` },
  { key: 'creator', header: '생성 주체', align: 'center', cell: (s) => CREATOR_LABEL[s.creator] },
  { key: 'at', header: '생성일', cell: (s) => s.createdAt },
  { key: 'reason', header: '변경 이유', cell: (s) => <span className="whitespace-normal">{s.changeReason}</span> },
  { key: 'approval', header: '승인 상태', align: 'center', cell: (s) => <ApprovalBadge status={s.approval} /> },
]

interface Props {
  strategy: Strategy | null
  onChange: (id: string, o: StrategyOverride) => void
}

export function StrategyDetail({ strategy: s, onChange }: Props) {
  const [confirm, setConfirm] = useState(false)

  if (!s) {
    return (
      <Region title="전략 상세" stateOverride="ready">
        <p className="py-10 text-center text-muted-foreground">왼쪽에서 전략을 선택하세요</p>
      </Region>
    )
  }
  const reason = notOrderableReason(s)
  const operating = s.approval === 'OPERATING'
  const familyVersions = STRATEGIES.filter((x) => x.family === s.family)
  const riskRows: [string, string][] = [
    ['주문당 최대 금액', formatKRW(s.riskLimits.maxOrderAmount)],
    ['종목 최대 비중', formatPercent(s.riskLimits.maxPositionWeight, 0)],
    ['일일 최대 주문 수', `${s.riskLimits.dailyMaxOrders}건`],
    ['중복 차단 구간', `${s.riskLimits.duplicateWindowSec}초`],
    ['전략 손실 한도', formatPercent(s.riskLimits.maxLossRate, 0)],
  ]
  const account = ACCOUNTS.find((a) => a.id === s.accountId)

  return (
    <Region title="전략 상세" hint={s.name}>
      <div className="grid gap-3">
        <Tabs defaultValue="overview" className="gap-3">
          <TabsList>
            <TabsTrigger value="overview">개요</TabsTrigger>
            <TabsTrigger value="risk">리스크 제한</TabsTrigger>
            <TabsTrigger value="dsl">전략 DSL</TabsTrigger>
            <TabsTrigger value="versions">버전 이력</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="grid gap-3">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3">
              <Fact label="전략명">{s.name}</Fact>
              <Fact label="family">{s.familyName}</Fact>
              <Fact label="버전">v{s.version}</Fact>
              <Fact label="부모 버전">{s.parentVersion === null ? '-' : `v${s.parentVersion} ← ${s.parentId}`}</Fact>
              <Fact label="생성 주체">{CREATOR_LABEL[s.creator]}</Fact>
              <Fact label="생성일">{s.createdAt}</Fact>
              <Fact label="승인 상태">
                <ApprovalBadge status={s.approval} />
              </Fact>
              <Fact label="승인자·승인일">{s.approvedAt ? `${s.approvedBy} · ${s.approvedAt}` : '승인 전'}</Fact>
              <Fact label="엔진 상태">
                <EngineBadge state={s.engine} />
              </Fact>
              <Fact label="대상 계좌">{account?.name ?? '-'}</Fact>
              <Fact label="주문 가능 여부">
                <OrderableBadge approval={s.approval} engine={s.engine} />
              </Fact>
              <Fact label="변경 이유">
                <span className="whitespace-normal font-normal">{s.changeReason}</span>
              </Fact>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">대상 종목</span>
              {s.universe.map((u) => (
                <Badge key={u} variant="outline">
                  {u}
                </Badge>
              ))}
            </div>
            {reason && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-destructive">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <div className="grid gap-0.5">
                  <b>주문 불가</b>
                  <span className="text-xs">{reason}</span>
                </div>
              </div>
            )}
          </TabsContent>
          <TabsContent value="risk" className="grid gap-2">
            <Table className="text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:h-8 [&_th]:px-2">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>항목</TableHead>
                  <TableHead className="text-right">값</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {riskRows.map(([k, v]) => (
                  <TableRow key={k}>
                    <TableCell>{k}</TableCell>
                    <TableCell className="text-right tabular-nums">{v}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              읽기 전용 표시입니다.
              <Button size="xs" variant="outline" disabled>
                편집
              </Button>
            </div>
          </TabsContent>
          <TabsContent value="dsl">
            <DslTab s={s} />
          </TabsContent>
          <TabsContent value="versions">
            <DataTable columns={versionColumns} rows={familyVersions} rowKey={(x) => x.id} />
          </TabsContent>
        </Tabs>

        <div className="grid gap-2 rounded-lg border border-dashed p-3">
          <span className="text-[11px] font-medium text-muted-foreground">사람(사용자) 전용 작업 — AI는 이 버튼을 누를 수 없습니다</span>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={s.approval !== 'PENDING_APPROVAL'} onClick={() => setConfirm(true)}>
              승인
            </Button>
            <Button size="sm" variant="outline" disabled={!operating} onClick={() => onChange(s.id, { approval: 'INACTIVE', engine: 'STOPPED' })}>
              비활성화
            </Button>
            <Button size="sm" variant="outline" disabled={!operating} onClick={() => onChange(s.id, { engine: s.engine === 'RUNNING' ? 'PAUSED' : 'RUNNING' })}>
              엔진 {s.engine === 'RUNNING' ? '일시정지' : '재개'}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {s.approval !== 'PENDING_APPROVAL' && `승인: 승인대기 상태에서만 가능합니다(현재 ${APPROVAL_LABEL[s.approval]}). `}
            {!operating && '비활성화·엔진 조작: 운영중 전략에서만 가능합니다. '}
            {operating && `현재 엔진 ${ENGINE_LABEL[s.engine]}.`}
          </p>
        </div>
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>전략 승인 확인</DialogTitle>
            <DialogDescription>승인하면 이 전략이 실시간 운영 대상이 됩니다.</DialogDescription>
          </DialogHeader>
          <p className="text-xs">
            {s.name} · {KIND_LABEL[s.kind]} · 대상 계좌 {account?.name ?? '지정 필요'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              취소
            </Button>
            <Button
              onClick={() => {
                onChange(s.id, { approval: 'OPERATING', engine: 'RUNNING', approvedAt: '2026-11-13', approvedBy: '사용자(본인)' })
                setConfirm(false)
                toast.success('전략을 승인했습니다', { description: '승인 이력에 승인자와 시각이 기록되었습니다' })
              }}
            >
              승인 확정
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Region>
  )
}
