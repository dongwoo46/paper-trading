import { useMemo, useState } from 'react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Heading } from '@astryxdesign/core/Heading'
import { List, ListItem } from '@astryxdesign/core/List'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Token } from '@astryxdesign/core/Token'
import { useToast } from '@astryxdesign/core/Toast'
import { MARKET_EVENTS, type AffectedStock, type MarketEvent, type Scenario, type SimulationStatus } from '../shared/data'
import { SIM_STATUS_LABEL, formatChangeRate, formatDateTime } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, GuideBanner, Num, ToneText } from '../ui/common'
import { asRows, rowSelectPlugin, type Row } from '../ui/table'

const KIND_LABEL = { NEWS: '뉴스', DISCLOSURE: '공시', MACRO: '매크로' } as const
const SIM_COLOR: Record<SimulationStatus, 'gray' | 'cyan' | 'green' | 'orange'> = { QUEUED: 'gray', RUNNING: 'cyan', DONE: 'green', FAILED: 'orange' }
const DIR = { up: '상승', down: '하락', flat: '중립' } as const
const opt = (all: string, list: string[]) => [{ value: 'ALL', label: all }, ...list.map((v) => ({ value: v, label: v }))]

export function EventsScreen() {
  const { nav } = useApp()
  const showToast = useToast()
  const [kind, setKind] = useState('ALL')
  const [cat, setCat] = useState('ALL')
  const [simF, setSimF] = useState('ALL')
  const [period, setPeriod] = useState('all')
  const [q, setQ] = useState('')
  const [sector, setSector] = useState<string | null>(null)
  const [selId, setSelId] = useState<string | null>(null)
  const [simOverride, setSimOverride] = useState<Record<string, Partial<MarketEvent['simulation']>>>({})
  const events = useMemo(() => MARKET_EVENTS.map((e) => ({ ...e, simulation: { ...e.simulation, ...(simOverride[e.id] ?? {}) } })), [simOverride])
  const cats = useMemo(() => [...new Set(MARKET_EVENTS.map((e) => e.category))], [])
  const list = useMemo(
    () =>
      events
        .filter((e) => (kind === 'ALL' || e.kind === kind) && (cat === 'ALL' || e.category === cat) && (simF === 'ALL' || e.simulation.status === simF) && (period === 'all' || e.at >= (period === 'week' ? '2026-11-06' : '2026-10-14')) && (!q || e.title.includes(q)) && (!sector || e.affectedSectors.includes(sector)))
        .sort((a, b) => (a.at < b.at ? 1 : -1)),
    [events, kind, cat, simF, period, q, sector],
  )
  const ev = events.find((e) => e.id === selId) ?? null
  const stockPlugin = useMemo(() => rowSelectPlugin<Row<AffectedStock>>(null, (r) => r.code, (r) => nav('chart', { code: r.code })), [nav])
  const run = (e: MarketEvent) => {
    setSimOverride((o) => ({ ...o, [e.id]: { status: 'RUNNING', progress: 20, startedAt: '2026-11-13T15:30:04', finishedAt: null } }))
    window.setTimeout(() => setSimOverride((o) => ({ ...o, [e.id]: { status: 'DONE', progress: 100, finishedAt: '2026-11-13T15:32:10', scenarioCount: 3 } })), 2500)
  }
  const st = ev?.simulation.status
  const sc = ev?.scenarios

  const scenarioCard = (label: string, s: Scenario, tone: number) => (
    <Card padding={3} key={label}>
      <VStack gap={1}>
        <HStack hAlign="between"><Text weight="semibold">{label}</Text><Num weight="semibold">{s.probability}%</Num></HStack>
        <ToneText value={tone} weight="semibold">{formatChangeRate(s.expectedImpactPct)}</ToneText>
        <Text type="supporting">{s.horizon}</Text>
        <Text type="supporting" maxLines={3}>{s.narrative}</Text>
      </VStack>
    </Card>
  )

  return (
    <VStack gap={4} padding={4}>
      <GuideBanner>AI는 주문을 직접 실행하지 않습니다. 승인된 전략만 운영됩니다.</GuideBanner>
      <Banner status="info" title="뉴스·공시·매크로 사건을 분류하고 시나리오별 영향을 시뮬레이션합니다. 결과는 참고 정보이며 주문을 만들지 않습니다." />
      <div className="grid grid-cols-[400px_minmax(0,1fr)] gap-4 max-xl:grid-cols-1">
        <Area title="사건 목록" subtitle={`총 ${list.length}건`} rows={6} padded={false} isEmpty={MARKET_EVENTS.length === 0} emptyText="수집된 사건이 없습니다">
          <VStack gap={2}>
            <VStack gap={2} paddingInline={4}>
              <HStack gap={2} wrap="wrap">
                <Selector size="sm" label="출처 종류" value={kind} onChange={setKind} options={[{ value: 'ALL', label: '출처 종류 전체' }, ...Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))]} width={150} />
                <Selector size="sm" label="사건 유형" value={cat} onChange={setCat} options={opt('사건 유형 전체', cats)} width={150} />
                <Selector size="sm" label="시뮬레이션 상태" value={simF} onChange={setSimF} options={[{ value: 'ALL', label: '시뮬레이션 전체' }, ...Object.entries(SIM_STATUS_LABEL).map(([value, label]) => ({ value, label }))]} width={160} />
              </HStack>
              <HStack gap={2} wrap="wrap" vAlign="center">
                <SegmentedControl size="sm" label="기간" value={period} onChange={setPeriod}>
                  <SegmentedControlItem value="week" label="1주" />
                  <SegmentedControlItem value="month" label="1개월" />
                  <SegmentedControlItem value="all" label="전체" />
                </SegmentedControl>
                <TextInput size="sm" label="사건 검색" isLabelHidden placeholder="제목 검색" value={q} onChange={(v: string) => setQ(v)} width={150} />
                {sector && <Token size="sm" color="blue" label={`섹터: ${sector}`} onRemove={() => setSector(null)} />}
              </HStack>
            </VStack>
            <List hasDividers>
              {list.map((e) => (
                <ListItem
                  key={e.id}
                  itemKey={e.id}
                  label={e.title}
                  isSelected={e.id === selId}
                  onClick={() => setSelId(e.id)}
                  description={
                    <HStack gap={1} wrap="wrap" vAlign="center">
                      <Text type="supporting">{formatDateTime(e.at)}</Text>
                      <Token size="sm" color="gray" label={KIND_LABEL[e.kind]} />
                      <Token size="sm" color="purple" label={e.category} />
                      <Text type="supporting">{e.source}</Text>
                      <Token size="sm" color={SIM_COLOR[e.simulation.status]} label={SIM_STATUS_LABEL[e.simulation.status]} />
                    </HStack>
                  }
                />
              ))}
            </List>
          </VStack>
        </Area>

        <VStack gap={4}>
          <Area title="사건 상세" rows={3}>
            {!ev ? <EmptyState isCompact title="왼쪽에서 사건을 선택하세요" /> : (
              <VStack gap={2}>
                <Heading level={4}>{ev.title}</Heading>
                <MetadataList orientation="horizontal">
                  <MetadataListItem label="일시">{formatDateTime(ev.at)}</MetadataListItem>
                  <MetadataListItem label="출처">{ev.source}</MetadataListItem>
                  <MetadataListItem label="사건 유형">{ev.category}</MetadataListItem>
                </MetadataList>
                <Text>{ev.summary}</Text>
              </VStack>
            )}
          </Area>

          <Area title="시나리오" rows={3}>
            {!ev || !sc ? <EmptyState isCompact title="왼쪽에서 사건을 선택하세요" /> : st === 'QUEUED' ? <EmptyState isCompact title="시뮬레이션 대기 중 — 결과 없음" /> : st === 'RUNNING' ? <Text color="secondary">분석 중…</Text> : st === 'FAILED' ? <Text color="secondary">시뮬레이션 실패 — 아래에서 재실행하세요</Text> : (
              <VStack gap={3}>
                <div className="flex h-3 w-full overflow-hidden rounded-full">
                  <div style={{ width: `${sc.bull.probability}%`, background: 'var(--color-error)' }} title={`강세 ${sc.bull.probability}%`} />
                  <div style={{ width: `${sc.neutral.probability}%`, background: 'var(--color-border-emphasized)' }} title={`중립 ${sc.neutral.probability}%`} />
                  <div style={{ width: `${sc.bear.probability}%`, background: 'var(--color-info)' }} title={`약세 ${sc.bear.probability}%`} />
                </div>
                <div className="grid grid-cols-3 gap-3 max-lg:grid-cols-1">
                  {scenarioCard('강세', sc.bull, 1)}
                  {scenarioCard('중립', sc.neutral, 0)}
                  {scenarioCard('약세', sc.bear, -1)}
                </div>
              </VStack>
            )}
          </Area>

          <Area title="영향 대상" rows={3} padded={false}>
            {!ev ? <EmptyState isCompact title="왼쪽에서 사건을 선택하세요" /> : st !== 'DONE' ? <EmptyState isCompact title={st === 'RUNNING' ? '분석 중…' : '시뮬레이션 대기 중 — 결과 없음'} /> : (
              <VStack gap={2}>
                <HStack gap={1} wrap="wrap" paddingInline={4}>
                  <Text type="supporting">영향 섹터</Text>
                  {ev.affectedSectors.map((s) => <Token key={s} size="sm" color={sector === s ? 'blue' : 'gray'} label={s} onClick={() => setSector(sector === s ? null : s)} />)}
                </HStack>
                <Table<Row<AffectedStock>>
                  density="compact"
                  data={asRows(ev.affectedStocks)}
                  idKey="code"
                  plugins={{ select: stockPlugin }}
                  columns={[
                    { key: 'name', header: '종목' },
                    { key: 'direction', header: '방향', align: 'center', renderCell: (r) => <ToneText value={r.direction === 'up' ? 1 : r.direction === 'down' ? -1 : 0}>{DIR[r.direction]}</ToneText> },
                    { key: 'impactPct', header: '예상 영향률', align: 'end', renderCell: (r) => <ToneText value={r.impactPct}>{formatChangeRate(r.impactPct)}</ToneText> },
                  ]}
                />
              </VStack>
            )}
          </Area>

          <div className="grid grid-cols-2 gap-4 max-2xl:grid-cols-1">
            <Area title="근거 문서" rows={3} padded={false}>
              {!ev ? <EmptyState isCompact title="왼쪽에서 사건을 선택하세요" /> : (
                <List hasDividers density="compact">
                  {ev.evidenceDocs.map((d) => <ListItem key={d.title} label={d.title} description={`${d.source} · ${d.date}`} onClick={() => showToast({ body: '문서 상세는 비교용 화면에서 미구현입니다', type: 'info' })} />)}
                </List>
              )}
            </Area>
            <Area title="시뮬레이션 상태" rows={3}>
              {!ev ? <EmptyState isCompact title="왼쪽에서 사건을 선택하세요" /> : (
                <VStack gap={2}>
                  {st === 'FAILED' && <Banner status="error" title="시뮬레이션이 실패했습니다" endContent={<Button size="sm" label="재실행" onClick={() => run(ev)} />} />}
                  <MetadataList columns={2}>
                    <MetadataListItem label="상태"><Token size="sm" color={SIM_COLOR[ev.simulation.status]} label={SIM_STATUS_LABEL[ev.simulation.status]} /></MetadataListItem>
                    <MetadataListItem label="엔진">{ev.simulation.engine}</MetadataListItem>
                    <MetadataListItem label="시작">{ev.simulation.startedAt ? formatDateTime(ev.simulation.startedAt) : '-'}</MetadataListItem>
                    <MetadataListItem label="종료">{ev.simulation.finishedAt ? formatDateTime(ev.simulation.finishedAt) : '-'}</MetadataListItem>
                    <MetadataListItem label="시나리오 생성 수">{ev.simulation.scenarioCount}개</MetadataListItem>
                  </MetadataList>
                  <ProgressBar label="진행률" value={ev.simulation.progress} max={100} hasValueLabel />
                  <HStack gap={2} vAlign="center">
                    <Button label={st === 'DONE' || st === 'FAILED' ? '시뮬레이션 재실행' : '시뮬레이션 실행'} isDisabled={st === 'RUNNING'} onClick={() => run(ev)} />
                    {st === 'RUNNING' && <Text type="supporting">분석 중…</Text>}
                  </HStack>
                </VStack>
              )}
            </Area>
          </div>
        </VStack>
      </div>
    </VStack>
  )
}
