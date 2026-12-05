import { useMemo, useState } from 'react'
import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { CodeBlock } from '@astryxdesign/core/CodeBlock'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Grid } from '@astryxdesign/core/Grid'
import { List, ListItem } from '@astryxdesign/core/List'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Tab, TabList } from '@astryxdesign/core/TabList'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { TextArea } from '@astryxdesign/core/TextArea'
import { Token } from '@astryxdesign/core/Token'
import { useToast } from '@astryxdesign/core/Toast'
import { AI_CANDIDATES, STRATEGIES, strategyDslJson, type AiCandidate, type EvidenceItem, type Revision } from '../shared/data'
import { APPROVAL_LABEL, formatChangeRate, formatDateTime, formatKRW, formatPercent, formatRatio } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, ApprovalToken, GuideBanner, KpiCard, Num, ToneText } from '../ui/common'
import { asRows, type Row } from '../ui/table'

const RESULT: Record<Revision['result'], { label: string; color: 'green' | 'gray' | 'orange' }> = {
  IMPROVED: { label: '개선', color: 'green' },
  NO_CHANGE: { label: '변화 없음', color: 'gray' },
  REVERTED: { label: '되돌림', color: 'orange' },
}
const FILTERS = ['ALL', 'CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING', 'REJECTED']

export function ResearchScreen() {
  const { patchStrategy, strategies } = useApp()
  const showToast = useToast()
  const [filter, setFilter] = useState('ALL')
  const [selId, setSelId] = useState<string | null>(null)
  const [tab, setTab] = useState('why')
  const [comment, setComment] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [local, setLocal] = useState<Record<string, Partial<AiCandidate>>>({})
  const list = useMemo(
    () => AI_CANDIDATES.map((c) => ({ ...c, ...(local[c.id] ?? {}) })).filter((c) => filter === 'ALL' || c.status === filter).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [local, filter],
  )
  const c = selId ? ({ ...AI_CANDIDATES.find((x) => x.id === selId)!, ...(local[selId] ?? {}) } as AiCandidate) : null
  const linked = c?.linkedStrategyId ? strategies.find((s) => s.id === c.linkedStrategyId) ?? STRATEGIES.find((s) => s.id === c.linkedStrategyId) : undefined

  const decide = (state: 'APPROVED' | 'REJECTED') => {
    if (!c) return
    const decision = { state, by: '사용자(본인)', at: '2026-11-13T15:30:04', comment: comment || null }
    setLocal((l) => ({ ...l, [c.id]: { status: state === 'APPROVED' ? 'OPERATING' : 'REJECTED', humanDecision: decision } }))
    if (state === 'APPROVED' && c.linkedStrategyId) patchStrategy(c.linkedStrategyId, { approval: 'OPERATING', engine: 'RUNNING', approvedAt: '2026-11-13', approvedBy: '사용자(본인)', accountId: linked?.accountId ?? 'ACC-LOCAL' })
    showToast({ body: state === 'APPROVED' ? '승인되었습니다. 이 전략이 실시간 운영 대상이 되었습니다' : '반려되었습니다', type: 'info' })
    setComment('')
  }
  const why =
    !c ? ''
    : c.status === 'VALIDATING' ? '검증 중이라 승인할 수 없습니다'
    : c.status === 'CANDIDATE' ? '후보 단계라 승인할 수 없습니다(검증 필요)'
    : c.status === 'OPERATING' ? '이미 승인되어 운영 중입니다'
    : c.status === 'REJECTED' ? '반려된 후보입니다'
    : c.status === 'INACTIVE' ? '비활성 전략입니다' : ''
  const canDecide = c?.status === 'PENDING_APPROVAL' && c.humanDecision.state === 'PENDING'
  const bt = c?.backtest

  return (
    <VStack gap={4} padding={4}>
      <GuideBanner>AI는 전략 후보와 근거만 제안합니다. 주문은 사람이 승인한 전략만 실행합니다.</GuideBanner>
      <div className="grid grid-cols-[360px_minmax(0,1fr)] gap-4 max-xl:grid-cols-1">
        <Area title="후보 목록" subtitle={`${list.length}건`} rows={5} padded={false} isEmpty={AI_CANDIDATES.length === 0} emptyText="제안된 후보가 없습니다">
          <VStack gap={2}>
            <div className="px-4">
              <SegmentedControl size="sm" label="상태 필터" value={filter} onChange={setFilter}>
                {FILTERS.map((f) => <SegmentedControlItem key={f} value={f} label={f === 'ALL' ? '전체' : APPROVAL_LABEL[f]} />)}
              </SegmentedControl>
            </div>
            <List hasDividers>
              {list.map((x) => (
                <ListItem
                  key={x.id}
                  itemKey={x.id}
                  label={x.title}
                  isSelected={x.id === selId}
                  onClick={() => setSelId(x.id)}
                  description={
                    <VStack gap={0.5}>
                      <HStack gap={2} vAlign="center"><Text type="supporting">{x.createdAt}</Text><ApprovalToken status={x.status} /><Text type="supporting">수정 {x.revisionLoop.used}/{x.revisionLoop.maxRevisions}</Text></HStack>
                      <Text type="supporting">{x.status === 'CANDIDATE' || x.status === 'VALIDATING' ? '백테스트 결과 없음' : `누적수익률 ${formatChangeRate(x.backtest.totalReturn)} · MDD ${formatPercent(x.backtest.mdd)}`}</Text>
                    </VStack>
                  }
                />
              ))}
            </List>
          </VStack>
        </Area>

        <VStack gap={4}>
          <Area title="후보 상세" subtitle={c?.title} rows={6}>
            {!c ? (
              <EmptyState isCompact title="왼쪽에서 후보를 선택하세요" />
            ) : (
              <VStack gap={3}>
                <TabList value={tab} onChange={setTab} size="sm" hasDivider>
                  <Tab value="why" label="근거·설명" />
                  <Tab value="bt" label="백테스트·리스크" />
                  <Tab value="loop" label="자동 수정 루프" />
                  <Tab value="dsl" label="전략 DSL" />
                  <Tab value="ver" label="버전 이력" />
                </TabList>
                {tab === 'why' && (
                  <VStack gap={3}>
                    <Text>{c.rationale}</Text>
                    {c.evidence.length === 0 ? (
                      <Text color="secondary">근거 없는 전략은 제안되지 않습니다</Text>
                    ) : (
                      <Table<Row<EvidenceItem>>
                        density="compact"
                        data={asRows(c.evidence)}
                        idKey="title"
                        columns={[
                          { key: 'kind', header: '유형' },
                          { key: 'title', header: '제목' },
                          { key: 'date', header: '일자' },
                          { key: 'relevance', header: '관련도', align: 'end', renderCell: (r) => <Num>{r.relevance}%</Num> },
                        ]}
                      />
                    )}
                  </VStack>
                )}
                {tab === 'bt' &&
                  (c.status === 'CANDIDATE' ? (
                    <EmptyState isCompact title="검증 대기 — 백테스트 결과 없음" />
                  ) : c.status === 'VALIDATING' ? (
                    <VStack gap={2}><ProgressBar label="검증 진행" isIndeterminate /><Text color="secondary">검증 진행 중</Text></VStack>
                  ) : (
                    bt && (
                      <VStack gap={3}>
                        <Grid columns={{ minWidth: 150 }} gap={3}>
                          <KpiCard label="기간" value={<span className="text-sm">{bt.period}</span>} />
                          <KpiCard label="누적수익률" value={<ToneText value={bt.totalReturn}>{formatChangeRate(bt.totalReturn)}</ToneText>} />
                          <KpiCard label="baseline 수익률" value={formatChangeRate(bt.baselineReturn)} />
                          <KpiCard label="MDD" value={formatPercent(bt.mdd)} />
                          <KpiCard label="샤프" value={formatRatio(bt.sharpe)} />
                          <KpiCard label="승률" value={formatPercent(bt.winRate)} />
                          <KpiCard label="손익비" value={formatRatio(bt.payoffRatio)} />
                          <KpiCard label="회전율" value={formatPercent(bt.turnover, 0)} sub={`baseline 대비 ${formatChangeRate(Math.round((bt.totalReturn - bt.baselineReturn) * 100) / 100)}p`} subValue={bt.totalReturn - bt.baselineReturn} />
                        </Grid>
                        <VStack gap={1}>
                          <Text weight="semibold">리스크 요약</Text>
                          <ul className="list-disc pl-5">{c.riskSummary.map((r) => <li key={r}><Text>{r}</Text></li>)}</ul>
                        </VStack>
                      </VStack>
                    )
                  ))}
                {tab === 'loop' && (
                  <VStack gap={2}>
                    <ProgressBar label="자동 수정 진행" value={c.revisionLoop.used} max={c.revisionLoop.maxRevisions} hasValueLabel formatValueLabel={() => `수정 ${c.revisionLoop.used} / 최대 ${c.revisionLoop.maxRevisions}회, 변경 범위 ±${c.revisionLoop.maxParamChangePct}% 이내`} />
                    <Table<Row<Revision>>
                      density="compact"
                      data={asRows(c.revisionLoop.revisions)}
                      idKey="no"
                      columns={[
                        { key: 'no', header: '회차', align: 'center' },
                        { key: 'at', header: '시각', renderCell: (r) => formatDateTime(r.at) },
                        { key: 'change', header: '변경 내용' },
                        { key: 'reason', header: '변경 이유' },
                        { key: 'sharpe', header: '샤프 전→후', align: 'end', renderCell: (r) => <Num>{formatRatio(r.sharpeBefore)} → {formatRatio(r.sharpeAfter)}</Num> },
                        { key: 'result', header: '결과', align: 'center', renderCell: (r) => <Token size="sm" color={RESULT[r.result].color} label={RESULT[r.result].label} /> },
                      ]}
                    />
                    {c.revisionLoop.used >= c.revisionLoop.maxRevisions && <Text type="supporting">수정 횟수 한도 도달 — 루프 종료</Text>}
                  </VStack>
                )}
                {tab === 'dsl' && (linked ? <CodeBlock code={strategyDslJson(linked)} language="json" maxHeight={380} /> : <EmptyState isCompact title="DSL 없음(반려됨)" />)}
                {tab === 'ver' && (
                  <List hasDividers density="compact">
                    {[...c.versions].reverse().map((v) => (
                      <ListItem key={v.version} itemKey={String(v.version)} label={`v${v.version} · ${v.by}`} description={`${v.at} · ${v.note}`} />
                    ))}
                  </List>
                )}
              </VStack>
            )}
          </Area>

          <Area title="승인·반려" rows={2}>
            {!c ? (
              <Text color="secondary">후보를 선택하면 사람의 결정을 기록할 수 있습니다</Text>
            ) : canDecide ? (
              <VStack gap={2}>
                <TextArea label="의견" value={comment} onChange={(v: string) => setComment(v)} />
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Button label="승인" variant="primary" onClick={() => setConfirm(true)} />
                  <Button label="반려" onClick={() => decide('REJECTED')} />
                  <Text type="supporting">승인하면 이 전략이 실시간 운영 대상이 됩니다</Text>
                </HStack>
              </VStack>
            ) : (
              <VStack gap={2}>
                <HStack gap={2} wrap="wrap">
                  <Button label="승인" isDisabled />
                  <Button label="반려" isDisabled />
                  <Text type="supporting">{why || '이미 결정되었습니다'}</Text>
                </HStack>
                {c.humanDecision.state !== 'PENDING' && (
                  <Banner status="info" title={`${c.humanDecision.state === 'APPROVED' ? '승인' : '반려'} · ${c.humanDecision.by} · ${formatDateTime(c.humanDecision.at ?? '')}`} description={c.humanDecision.comment ?? '의견 없음'} />
                )}
              </VStack>
            )}
          </Area>
        </VStack>
      </div>
      {c && (
        <AlertDialog
          isOpen={confirm}
          onOpenChange={setConfirm}
          title="승인 확인"
          description={`전략: ${linked?.name ?? c.title} / 대상 계좌: ${linked?.accountId ?? 'ACC-LOCAL'} / 리스크 제한: 주문당 ${formatKRW(linked?.riskLimits.maxOrderAmount ?? 0)}, 손실 한도 ${formatPercent(linked?.riskLimits.maxLossRate ?? 0)} / 백테스트: 누적 ${formatChangeRate(c.backtest.totalReturn)}, MDD ${formatPercent(c.backtest.mdd)}, 샤프 ${formatRatio(c.backtest.sharpe)}`}
          actionLabel="승인 확정"
          cancelLabel="취소"
          onAction={() => decide('APPROVED')}
        />
      )}
    </VStack>
  )
}
