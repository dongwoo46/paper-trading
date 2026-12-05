import { useEffect, useMemo, useState } from 'react'
import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { CodeBlock } from '@astryxdesign/core/CodeBlock'
import { Collapsible } from '@astryxdesign/core/Collapsible'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Grid } from '@astryxdesign/core/Grid'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Step, Stepper } from '@astryxdesign/core/Stepper'
import { Tab, TabList } from '@astryxdesign/core/TabList'
import { Table, useTableRowExpansion } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Token } from '@astryxdesign/core/Token'
import { useToast } from '@astryxdesign/core/Toast'
import { SIGNAL_LOGS, STRATEGIES, strategyDslJson, type SignalLog, type Strategy, type StrategyKind } from '../shared/data'
import { formatDateTime, formatKRW, formatMs, formatPercent, formatQty, APPROVAL_LABEL, CREATOR_LABEL, ENGINE_LABEL, VALIDATION_LABEL } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, ApprovalToken, EngineToken, GuideBanner, KpiCard, Num, OrderableToken, SideToken } from '../ui/common'
import { asRows, rowSelectPlugin, useSort, type Row } from '../ui/table'

export const KIND_LABEL: Record<StrategyKind, string> = {
  PRICE_BREAKOUT_BUY: '가격 돌파 매수',
  STOP_LOSS: '손절',
  TAKE_PROFIT: '익절',
  LOSS_RATE_SELL: '손실률 매도',
  MA_CROSS: '이동평균 교차',
}
const opt = (label: string, list: { value: string; label: string }[]) => [{ value: 'ALL', label }, ...list]
const labelOpts = (m: Record<string, string>, keys: string[]) => keys.map((k) => ({ value: k, label: m[k] }))
const APPROVALS = ['CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING', 'INACTIVE']
const ENGINES = ['RUNNING', 'PAUSED', 'STOPPED', 'NOT_DEPLOYED']
const VALIDATIONS = ['PASSED', 'REJECTED_RISK', 'REJECTED_DUPLICATE', 'REJECTED_NOT_ORDERABLE']
const VAL_COLOR = { PASSED: 'green', REJECTED_RISK: 'orange', REJECTED_DUPLICATE: 'yellow', REJECTED_NOT_ORDERABLE: 'gray' } as const

type SRow = Row<Strategy>
type LRow = Row<SignalLog>

export function StrategyScreen() {
  const { strategies, patchStrategy, params, demo } = useApp()
  const showToast = useToast()
  const [approval, setApproval] = useState('ALL')
  const [engine, setEngine] = useState(params.engine ?? 'ALL')
  const [creator, setCreator] = useState('ALL')
  const [kind, setKind] = useState('ALL')
  const [family, setFamily] = useState('ALL')
  const [q, setQ] = useState('')
  const [view, setView] = useState('list')
  const [selId, setSelId] = useState<string | null>(params.strategyId ?? null)
  useEffect(() => {
    if (params.engine) setEngine(params.engine)
  }, [params.engine])

  const families = useMemo(() => [...new Map(STRATEGIES.map((s) => [s.family, s.familyName])).entries()].map(([value, label]) => ({ value, label })), [])
  const filtered = useMemo(
    () =>
      strategies.filter(
        (s) =>
          (approval === 'ALL' || s.approval === approval) &&
          (engine === 'ALL' || s.engine === engine) &&
          (creator === 'ALL' || s.creator === creator) &&
          (kind === 'ALL' || s.kind === kind) &&
          (family === 'ALL' || s.family === family) &&
          (!q || s.name.includes(q)),
      ),
    [strategies, approval, engine, creator, kind, family, q],
  )
  const sort = useSort<Strategy>('default', 'ascending', {
    default: (r) => `${r.family}-${String(r.version).padStart(3, '0')}`,
    name: (r) => r.name,
    version: (r) => r.version,
    lastSignalAt: (r) => r.lastSignalAt ?? '',
    signals24h: (r) => r.signals24h,
  })
  const sel = strategies.find((s) => s.id === selId) ?? null
  const selPlugin = useMemo(() => rowSelectPlugin<SRow>(selId, (r) => r.id, (r) => setSelId(r.id)), [selId])
  const resetFilters = () => { setApproval('ALL'); setEngine('ALL'); setCreator('ALL'); setKind('ALL'); setFamily('ALL'); setQ('') }

  return (
    <VStack gap={4} padding={4}>
      <GuideBanner>AI는 주문을 직접 실행하지 않습니다. 승인된 전략만 운영됩니다.</GuideBanner>

      <Area title="엔진 요약" rows={2}>
        <Grid columns={{ minWidth: 170 }} gap={3}>
          <KpiCard label="전체 전략" value={`${strategies.length}개`} />
          <KpiCard label="운영중" value={`${strategies.filter((s) => s.approval === 'OPERATING').length}개`} />
          <KpiCard label="승인 대기" value={`${strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length}건`} />
          <KpiCard label="엔진 실행 중" value={`${strategies.filter((s) => s.engine === 'RUNNING').length}개`} />
          <KpiCard label="최근 24시간 signal" value={`${strategies.reduce((a, s) => a + s.signals24h, 0)}건`} />
        </Grid>
      </Area>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,520px)] gap-4 max-[1800px]:grid-cols-1">
        <Area
          title="전략 목록"
          subtitle={`${filtered.length}개`}
          rows={6}
          padded={false}
          isEmpty={strategies.length === 0}
          emptyText="등록된 전략이 없습니다"
          emptyAction={{ label: '전략 등록', onClick: () => showToast({ body: '전략 등록은 비교용 화면에서 동작하지 않습니다', type: 'info' }) }}
          extra={
            <SegmentedControl size="sm" label="보기" value={view} onChange={setView}>
              <SegmentedControlItem value="list" label="목록" />
              <SegmentedControlItem value="lineage" label="버전 계보" />
            </SegmentedControl>
          }
        >
          <VStack gap={0}>
            <HStack gap={2} wrap="wrap" paddingInline={4} paddingBlockEnd={3} vAlign="end">
              <Selector size="sm" label="승인 상태" value={approval} onChange={setApproval} options={opt('승인 상태 전체', labelOpts(APPROVAL_LABEL, APPROVALS))} width={150} />
              <Selector size="sm" label="엔진 상태" value={engine} onChange={setEngine} options={opt('엔진 상태 전체', labelOpts(ENGINE_LABEL, ENGINES))} width={150} />
              <Selector size="sm" label="생성 주체" value={creator} onChange={setCreator} options={opt('생성 주체 전체', labelOpts(CREATOR_LABEL, ['LLM', 'USER']))} width={140} />
              <Selector size="sm" label="규칙 종류" value={kind} onChange={setKind} options={opt('규칙 종류 전체', labelOpts(KIND_LABEL, Object.keys(KIND_LABEL)))} width={160} />
              <Selector size="sm" label="family" value={family} onChange={setFamily} options={opt('family 전체', families)} width={160} />
              <TextInput size="sm" label="전략명 검색" isLabelHidden placeholder="전략명 검색" value={q} onChange={(v: string) => setQ(v)} width={170} />
            </HStack>
            {filtered.length === 0 ? (
              <EmptyState isCompact title="조건에 맞는 전략이 없습니다" actions={<Button size="sm" label="필터 초기화" onClick={resetFilters} />} />
            ) : view === 'list' ? (
              <Table<SRow>
                density="compact"
                data={asRows(sort.apply(filtered))}
                idKey="id"
                plugins={{ sortable: sort.plugin, select: selPlugin }}
                columns={[
                  {
                    key: 'name',
                    header: '전략명',
                    sortable: true,
                    renderCell: (r) => (
                      <VStack gap={0}>
                        <Text weight="medium">{r.name}</Text>
                        <Text type="supporting">{KIND_LABEL[r.kind]}</Text>
                      </VStack>
                    ),
                  },
                  { key: 'familyName', header: '전략 family' },
                  { key: 'version', header: '버전', align: 'center', sortable: true, renderCell: (r) => `v${r.version}` },
                  { key: 'parent', header: '부모 버전', align: 'center', renderCell: (r) => (r.parentId ? `v${r.parentVersion} ← ${r.parentId}` : '-') },
                  { key: 'kind', header: '규칙 종류', align: 'center', renderCell: (r) => KIND_LABEL[r.kind] },
                  { key: 'creator', header: '생성 주체', align: 'center', renderCell: (r) => CREATOR_LABEL[r.creator] },
                  { key: 'approval', header: '승인 상태', align: 'center', renderCell: (r) => <ApprovalToken status={r.approval} /> },
                  { key: 'engine', header: '엔진 상태', align: 'center', renderCell: (r) => <EngineToken engine={r.engine} /> },
                  { key: 'orderable', header: '주문 가능', align: 'center', renderCell: (r) => <OrderableToken approval={r.approval} engine={r.engine} /> },
                  { key: 'accountId', header: '대상 계좌', renderCell: (r) => r.accountId ?? '-' },
                  { key: 'lastSignalAt', header: '최근 signal', sortable: true, renderCell: (r) => (r.lastSignalAt ? formatDateTime(r.lastSignalAt) : '-') },
                  { key: 'signals24h', header: '24시간 signal', align: 'end', sortable: true, renderCell: (r) => <Num>{r.signals24h}</Num> },
                ]}
              />
            ) : (
              <Lineage list={filtered} selId={selId} onSelect={setSelId} />
            )}
          </VStack>
        </Area>

        <Detail s={sel} onApprove={(s) => { patchStrategy(s.id, { approval: 'OPERATING', engine: 'RUNNING', approvedAt: '2026-11-13', approvedBy: '사용자(본인)', accountId: s.accountId ?? 'ACC-LOCAL' }); showToast({ body: `${s.name} 승인 — 운영 대상이 되었습니다`, type: 'info' }) }}
          onDeactivate={(s) => patchStrategy(s.id, { approval: 'INACTIVE', engine: 'STOPPED' })}
          onToggleEngine={(s) => patchStrategy(s.id, { engine: s.engine === 'RUNNING' ? 'PAUSED' : 'RUNNING' })} />
      </div>

      <SignalLogs sel={sel} demo={demo} />
    </VStack>
  )
}

function Lineage({ list, selId, onSelect }: { list: Strategy[]; selId: string | null; onSelect: (id: string) => void }) {
  const fams = [...new Set(list.map((s) => s.family))]
  return (
    <VStack gap={3} paddingInline={4} paddingBlockEnd={4}>
      {fams.map((f) => {
        const items = list.filter((s) => s.family === f).sort((a, b) => a.version - b.version)
        return (
          <VStack key={f} gap={1}>
            <Text weight="semibold">{items[0].familyName}</Text>
            <HStack gap={2} wrap="wrap" vAlign="center">
              {items.map((s, i) => (
                <HStack key={s.id} gap={2} vAlign="center">
                  {i > 0 && <Text color="secondary">→</Text>}
                  <Button size="sm" variant={s.id === selId ? 'primary' : 'secondary'} label={`v${s.version}`} onClick={() => onSelect(s.id)} />
                  <ApprovalToken status={s.approval} />
                </HStack>
              ))}
            </HStack>
          </VStack>
        )
      })}
    </VStack>
  )
}

function Detail({ s, onApprove, onDeactivate, onToggleEngine }: { s: Strategy | null; onApprove: (s: Strategy) => void; onDeactivate: (s: Strategy) => void; onToggleEngine: (s: Strategy) => void }) {
  const [tab, setTab] = useState('overview')
  const [confirm, setConfirm] = useState(false)
  const { strategies } = useApp()
  const reason = s
    ? s.approval !== 'OPERATING'
      ? s.approval === 'INACTIVE'
        ? '비활성 전략입니다. 주문이 생성되지 않습니다'
        : '승인 전 전략입니다. 승인되기 전에는 주문이 생성되지 않습니다'
      : s.engine === 'PAUSED'
        ? '엔진이 일시정지 상태입니다'
        : s.engine !== 'RUNNING'
          ? '엔진이 실행 중이 아닙니다'
          : null
    : null
  const history = s ? strategies.filter((x) => x.family === s.family).sort((a, b) => a.version - b.version) : []
  const r = s?.riskLimits
  const dsl = s?.dsl
  return (
    <Area title="전략 상세" subtitle={s ? s.name : undefined} rows={6}>
      {!s ? (
        <EmptyState isCompact title="왼쪽에서 전략을 선택하세요" />
      ) : (
        <VStack gap={3}>
          <TabList value={tab} onChange={setTab} size="sm" hasDivider>
            <Tab value="overview" label="개요" />
            <Tab value="risk" label="리스크 제한" />
            <Tab value="dsl" label="전략 DSL" />
            <Tab value="versions" label="버전 이력" />
          </TabList>
          {tab === 'overview' && (
            <VStack gap={3}>
              {reason && <Banner status="warning" title="주문 불가" description={reason} />}
              <MetadataList columns={2}>
                <MetadataListItem label="전략명">{s.name}</MetadataListItem>
                <MetadataListItem label="family">{s.familyName}</MetadataListItem>
                <MetadataListItem label="버전">v{s.version}</MetadataListItem>
                <MetadataListItem label="부모 버전">{s.parentId ? `v${s.parentVersion} ← ${s.parentId}` : '-'}</MetadataListItem>
                <MetadataListItem label="생성 주체">{CREATOR_LABEL[s.creator]}</MetadataListItem>
                <MetadataListItem label="생성일">{s.createdAt}</MetadataListItem>
                <MetadataListItem label="변경 이유">{s.changeReason}</MetadataListItem>
                <MetadataListItem label="승인 상태"><ApprovalToken status={s.approval} /></MetadataListItem>
                <MetadataListItem label="승인자·승인일">{s.approvedAt ? `${s.approvedBy} · ${s.approvedAt}` : '승인 전'}</MetadataListItem>
                <MetadataListItem label="엔진 상태"><EngineToken engine={s.engine} /></MetadataListItem>
                <MetadataListItem label="주문 가능 여부"><OrderableToken approval={s.approval} engine={s.engine} /></MetadataListItem>
              </MetadataList>
              <HStack gap={1} wrap="wrap">
                <Text type="supporting">대상 종목</Text>
                {s.universe.map((u) => <Token key={u} size="sm" label={u} />)}
              </HStack>
              <HStack gap={2} wrap="wrap">
                <Button label="승인" variant="primary" isDisabled={s.approval !== 'PENDING_APPROVAL'} onClick={() => setConfirm(true)} />
                <Button label="비활성화" isDisabled={s.approval !== 'OPERATING'} onClick={() => onDeactivate(s)} />
                <Button label={s.engine === 'RUNNING' ? '엔진 일시정지' : '엔진 재개'} isDisabled={s.approval !== 'OPERATING'} onClick={() => onToggleEngine(s)} />
              </HStack>
              <Text type="supporting">
                {s.approval !== 'PENDING_APPROVAL' ? '승인은 «승인대기» 상태에서만 사람이 누를 수 있습니다. ' : '승인은 사람(사용자)만 누를 수 있습니다. '}
                {s.approval !== 'OPERATING' ? '비활성화·엔진 제어는 «운영중» 전략에서만 가능합니다.' : ''}
              </Text>
            </VStack>
          )}
          {tab === 'risk' && r && (
            <VStack gap={2}>
              <Table
                density="compact"
                data={[
                  { k: 'a', name: '주문당 최대 금액', value: formatKRW(r.maxOrderAmount) },
                  { k: 'b', name: '종목 최대 비중', value: formatPercent(r.maxPositionWeight) },
                  { k: 'c', name: '일일 최대 주문 수', value: `${r.dailyMaxOrders}건` },
                  { k: 'd', name: '중복 차단 구간', value: `${r.duplicateWindowSec}초` },
                  { k: 'e', name: '전략 손실 한도', value: formatPercent(r.maxLossRate) },
                ]}
                idKey="k"
                columns={[
                  { key: 'name', header: '항목' },
                  { key: 'value', header: '값', align: 'end', renderCell: (x) => <Num weight="semibold">{x.value as string}</Num> },
                ]}
              />
              <HStack hAlign="end"><Button size="sm" label="편집" isDisabled /></HStack>
            </VStack>
          )}
          {tab === 'dsl' && dsl && (
            <VStack gap={2}>
              <MetadataList>
                <MetadataListItem label="진입 조건">{dsl.entry ? `${dsl.entry.rule} ${JSON.stringify(dsl.entry.params)}` : '없음(청산 전용)'}</MetadataListItem>
                <MetadataListItem label="청산 조건">{dsl.exit.map((e) => e.rule).join(', ')}</MetadataListItem>
                <MetadataListItem label="포지션 크기">{dsl.positionSize.mode === 'FIXED_AMOUNT' ? `고정 금액 ${formatKRW(dsl.positionSize.value)}` : `자산 대비 ${dsl.positionSize.value}%`}</MetadataListItem>
                <MetadataListItem label="보유 기간">최대 {dsl.holdingPeriod.maxDays}일</MetadataListItem>
                <MetadataListItem label="리스크 제한">주문당 {formatKRW(dsl.riskLimits.maxOrderAmount)} · 손실 한도 {formatPercent(dsl.riskLimits.maxLossRate)}</MetadataListItem>
              </MetadataList>
              <Collapsible trigger={<Text weight="semibold">DSL JSON</Text>} defaultIsOpen>
                <CodeBlock code={strategyDslJson(s)} language="json" maxHeight={360} />
              </Collapsible>
            </VStack>
          )}
          {tab === 'versions' && (
            <Table<Row<Strategy>>
              density="compact"
              data={asRows(history)}
              idKey="id"
              columns={[
                { key: 'version', header: '버전', renderCell: (x) => `v${x.version}` },
                { key: 'creator', header: '생성 주체', renderCell: (x) => CREATOR_LABEL[x.creator] },
                { key: 'createdAt', header: '생성일' },
                { key: 'changeReason', header: '변경 이유' },
                { key: 'approval', header: '승인 상태', align: 'center', renderCell: (x) => <ApprovalToken status={x.approval} /> },
              ]}
            />
          )}
          <AlertDialog
            isOpen={confirm}
            onOpenChange={setConfirm}
            title="이 전략을 승인할까요?"
            description="승인하면 이 전략이 실시간 운영 대상이 됩니다. 승인은 사람만 할 수 있으며 승인자와 시각이 이력에 남습니다."
            actionLabel="승인 확정"
            cancelLabel="취소"
            onAction={() => onApprove(s)}
          />
        </VStack>
      )}
    </Area>
  )
}

function SignalLogs({ sel, demo }: { sel: Strategy | null; demo: string }) {
  const { strategies } = useApp()
  const [val, setVal] = useState('ALL')
  const [stg, setStg] = useState('ALL')
  const [code, setCode] = useState('ALL')
  const [period, setPeriod] = useState('week')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const codes = useMemo(() => [...new Map(SIGNAL_LOGS.map((l) => [l.code, l.name])).entries()].map(([value, label]) => ({ value, label })), [])
  const effStg = sel ? sel.id : stg
  const rows = useMemo(
    () => SIGNAL_LOGS.filter((l) => (val === 'ALL' || l.validation === val) && (effStg === 'ALL' || l.strategyId === effStg) && (code === 'ALL' || l.code === code) && (period === 'all' || (period === 'today' ? l.at.startsWith('2026-11-13') : l.at >= '2026-11-06'))),
    [val, effStg, code, period],
  )
  const sort = useSort<SignalLog>('at', 'descending', { at: (r) => r.at, latencyMs: (r) => r.latencyMs })
  const expansion = useExpansion(expanded, setExpanded)
  return (
    <Area
      title="signal·자동 주문 로그"
      subtitle={sel ? `선택 전략: ${sel.name}` : '전체 전략'}
      rows={5}
      padded={false}
      isEmpty={rows.length === 0 && demo === 'normal'}
      emptyText="signal이 없습니다"
    >
      <VStack gap={0}>
        <HStack gap={2} wrap="wrap" paddingInline={4} paddingBlockEnd={3} vAlign="end">
          <Selector size="sm" label="검증 결과" value={val} onChange={setVal} options={opt('검증 결과 전체', labelOpts(VALIDATION_LABEL, VALIDATIONS))} width={190} />
          <Selector size="sm" label="전략" value={effStg} isDisabled={Boolean(sel)} onChange={setStg} options={opt('전략 전체', strategies.map((s) => ({ value: s.id, label: s.name })))} width={230} />
          <Selector size="sm" label="종목" hasSearch value={code} onChange={setCode} options={opt('종목 전체', codes)} width={150} />
          <SegmentedControl size="sm" label="기간" value={period} onChange={setPeriod}>
            <SegmentedControlItem value="today" label="오늘" />
            <SegmentedControlItem value="week" label="1주" />
            <SegmentedControlItem value="all" label="전체" />
          </SegmentedControl>
        </HStack>
        <div className="max-h-[520px] overflow-auto">
          <Table<LRow>
            density="compact"
            data={asRows(sort.apply(rows))}
            idKey="id"
            plugins={{ sortable: sort.plugin, expansion }}
            columns={[
              { key: 'at', header: '시각', sortable: true, renderCell: (r) => formatDateTime(r.at) },
              { key: 'strategyName', header: '전략명' },
              { key: 'name', header: '종목' },
              { key: 'side', header: '구분', align: 'center', renderCell: (r) => <SideToken side={r.side} /> },
              { key: 'rule', header: '조건' },
              { key: 'triggerPrice', header: '기준가', align: 'end', renderCell: (r) => <Num>{formatKRW(r.triggerPrice)}</Num> },
              { key: 'qty', header: '수량', align: 'end', renderCell: (r) => <Num>{formatQty(r.qty)}</Num> },
              { key: 'validation', header: '검증 결과', align: 'center', renderCell: (r) => <Token size="sm" color={VAL_COLOR[r.validation]} label={VALIDATION_LABEL[r.validation]} /> },
              { key: 'rejectReason', header: '사유', renderCell: (r) => r.rejectReason ?? '-' },
              { key: 'orderId', header: '생성 주문', renderCell: (r) => (r.orderId ? `${r.orderId} · ${r.orderStatus}` : '-') },
              { key: 'latencyMs', header: '지연', align: 'end', sortable: true, renderCell: (r) => <Num>{formatMs(r.latencyMs)}</Num> },
            ]}
          />
        </div>
      </VStack>
    </Area>
  )
}

function useExpansion(expanded: Set<string>, set: (s: Set<string>) => void) {
  return useTableRowExpansion<LRow>({
    expandedKeys: expanded,
    onToggle: (k) => { const n = new Set(expanded); if (n.has(k)) n.delete(k); else n.add(k); set(n) },
    getRowKey: (r) => r.id,
    getRowLabel: (r) => r.id,
    hasRowClickExpansion: true,
    renderExpanded: (r) => <Pipeline log={r} />,
  }) as never
}

function Pipeline({ log }: { log: SignalLog }) {
  const blocked = log.validation !== 'PASSED'
  return (
    <VStack gap={2} padding={3}>
      <Stepper activeStep={blocked ? 1 : 4} density="compact">
        <Step step={0} label="signal 발생" description={formatDateTime(log.at)} />
        <Step step={1} label="Spring 검증" description="주문 가능 여부·리스크·중복" status={blocked ? 'error' : undefined} />
        <Step step={2} label="모의 주문 생성" description={log.orderId ?? '생성되지 않음'} isDisabled={blocked} />
        <Step step={3} label="포트폴리오 반영" description={blocked ? '-' : '반영 완료'} isDisabled={blocked} />
      </Stepper>
      {blocked && <Text type="supporting">차단 단계: Spring 검증 — {log.rejectReason}</Text>}
    </VStack>
  )
}
