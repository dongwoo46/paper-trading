import { useMemo, useState } from 'react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { Collapsible } from '@astryxdesign/core/Collapsible'
import { Grid } from '@astryxdesign/core/Grid'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { ToggleButton } from '@astryxdesign/core/ToggleButton'
import { Token } from '@astryxdesign/core/Token'
import { BASELINE_PERF, CLONE_ACCOUNTS, STRATEGIES, STRATEGY_PERFORMANCE, getComparisonRows, type ComparisonRow, type PerfSeries } from '../shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatRatio } from '../shared/format'
import { Area, ApprovalToken, ModeToken, Num, OrderableToken, ToneText } from '../ui/common'
import { HoverLine, Legend, LineChart, type LineHover, type LineSpec } from '../ui/charts'
import { asRows, useSort, type Row } from '../ui/table'

const TOKENS = ['--color-data-categorical-blue', '--color-data-categorical-orange', '--color-data-categorical-purple', '--color-data-categorical-teal']
const KIND_TEXT = { BASELINE: 'baseline', CLONE: '', STRATEGY: '' } as const
const fp = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)}%p`

export function CompareScreen() {
  const [sel, setSel] = useState<string[]>(CLONE_ACCOUNTS.map((c) => c.id))
  const [range, setRange] = useState('90')
  const [hover, setHover] = useState<LineHover | null>(null)
  const rows = useMemo(() => getComparisonRows(), [])
  const chosen = rows.filter((r) => r.kind === 'BASELINE' || sel.includes(r.id))
  const sort = useSort<ComparisonRow>('cumReturn', 'descending', { cumReturn: (r) => r.cumReturn, excess: (r) => r.excess, mdd: (r) => r.mdd, sharpe: (r) => r.sharpe, winRate: (r) => r.winRate, payoffRatio: (r) => r.payoffRatio })
  const body = chosen.filter((r) => r.kind !== 'BASELINE')
  const ordered = [...chosen.filter((r) => r.kind === 'BASELINE'), ...sort.apply(body)]
  const best = (key: keyof ComparisonRow, higher = true) => {
    const vals = body.length ? chosen.filter((r) => r.kind !== 'BASELINE' || key === 'cumReturn' || key === 'mdd' || key === 'sharpe') : chosen
    const v = vals.map((r) => r[key] as number)
    return higher ? Math.max(...v) : Math.min(...v)
  }
  const bests = { cumReturn: best('cumReturn'), excess: best('excess'), mdd: best('mdd'), sharpe: best('sharpe'), winRate: best('winRate'), payoffRatio: best('payoffRatio') }
  const cell = (r: ComparisonRow, key: keyof typeof bests, node: React.ReactNode, skipBaseline = false) =>
    r.kind === 'BASELINE' && skipBaseline ? '-' : (
      <HStack gap={1} hAlign="end" vAlign="center">
        {r[key] === bests[key] && body.length > 0 && r.kind !== 'BASELINE' && <Token size="sm" color="yellow" label="최고" />}
        {node}
      </HStack>
    )

  const perfs: PerfSeries[] = [BASELINE_PERF, ...CLONE_ACCOUNTS.filter((c) => sel.includes(c.id)).map((c) => c.perf)]
  const n = Number(range)
  const lines = useMemo<LineSpec[]>(
    () => perfs.map((p, i) => ({ id: p.id, name: p.kind === 'BASELINE' ? 'baseline' : p.name, color: TOKENS[i % TOKENS.length], dashed: p.kind === 'BASELINE', data: p.series.slice(-n).map((x) => ({ time: x.date, value: x.cumReturn })), format: (v: number) => formatChangeRate(v) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sel, n],
  )
  const cloneSel = CLONE_ACCOUNTS.filter((c) => sel.includes(c.id))

  return (
    <VStack gap={4} padding={4}>
      <Banner status="info" title="내 전략과 다른 사람 전략을 복제한 별도 계좌에서 같은 기간·같은 초기자본으로 운영한 결과를 비교합니다." />
      <Area title="비교 대상" rows={1}>
        <HStack gap={1} wrap="wrap">
          <ToggleButton size="sm" label="baseline (고정)" isPressed isDisabled />
          {CLONE_ACCOUNTS.map((c) => (
            <ToggleButton key={c.id} size="sm" label={c.name} isPressed={sel.includes(c.id)} onPressedChange={(p: boolean) => setSel(p ? [...sel, c.id] : sel.filter((x) => x !== c.id))} />
          ))}
        </HStack>
      </Area>

      <Area title="비교 표" rows={4} padded={false}>
        <Table<Row<ComparisonRow>>
          density="compact"
          data={asRows(ordered)}
          idKey="id"
          plugins={{ sortable: sort.plugin }}
          columns={[
            {
              key: 'name',
              header: '대상',
              renderCell: (r) => {
                const c = CLONE_ACCOUNTS.find((x) => x.id === r.id)
                return (
                  <HStack gap={2} vAlign="center">
                    <Text weight="medium">{r.name}</Text>
                    {c ? <ModeToken mode={c.mode} /> : <Token size="sm" color="gray" label={KIND_TEXT.BASELINE} />}
                  </HStack>
                )
              },
            },
            { key: 'kind', header: '구분', align: 'center', renderCell: (r) => (r.kind === 'BASELINE' ? 'baseline' : CLONE_ACCOUNTS.find((c) => c.id === r.id)?.sourceType === 'MINE' ? '내 전략' : '타인 전략 복제') },
            { key: 'cumReturn', header: '누적수익률', align: 'end', sortable: true, renderCell: (r) => cell(r, 'cumReturn', <ToneText value={r.cumReturn}>{formatChangeRate(r.cumReturn)}</ToneText>) },
            { key: 'excess', header: 'baseline 대비 초과수익', align: 'end', sortable: true, renderCell: (r) => cell(r, 'excess', r.kind === 'BASELINE' ? <Num>-</Num> : <ToneText value={r.excess}>{fp(r.excess)}</ToneText>) },
            { key: 'mdd', header: 'MDD', align: 'end', sortable: true, renderCell: (r) => cell(r, 'mdd', <Num>{formatPercent(r.mdd)}</Num>) },
            { key: 'sharpe', header: '샤프', align: 'end', sortable: true, renderCell: (r) => cell(r, 'sharpe', <Num>{formatRatio(r.sharpe)}</Num>) },
            { key: 'winRate', header: '승률', align: 'end', sortable: true, renderCell: (r) => cell(r, 'winRate', <Num>{formatPercent(r.winRate)}</Num>, true) },
            { key: 'payoffRatio', header: '손익비', align: 'end', sortable: true, renderCell: (r) => cell(r, 'payoffRatio', <Num>{formatRatio(r.payoffRatio)}</Num>, true) },
          ]}
        />
      </Area>

      <Area
        title="누적수익률 곡선"
        rows={6}
        extra={
          <SegmentedControl size="sm" label="기간" value={range} onChange={setRange}>
            <SegmentedControlItem value="22" label="1개월" />
            <SegmentedControlItem value="90" label="3개월" />
          </SegmentedControl>
        }
      >
        <VStack gap={2}>
          {cloneSel.length === 0 && <Text type="supporting">선택된 복제 계좌가 없어 baseline 선만 표시합니다.</Text>}
          <HStack hAlign="between" wrap="wrap" gap={2}>
            <Legend items={lines.map((l) => ({ name: l.name, token: l.color }))} />
            <HoverLine hover={hover} />
          </HStack>
          <LineChart lines={lines} height={300} onHover={setHover} />
        </VStack>
      </Area>

      <Area title="구간별 성과" rows={4} padded={false}>
        <Table
          density="compact"
          data={BASELINE_PERF.segments.map((s, i) => ({ label: s.label, i }))}
          idKey="label"
          columns={[
            { key: 'label', header: '구간' },
            ...cloneSel.map((c) => ({
              key: c.id,
              header: c.name,
              align: 'end' as const,
              renderCell: (r: { i: number }) => {
                const seg = c.perf.segments[r.i]
                const base = BASELINE_PERF.segments[r.i].baseline
                return (
                  <HStack gap={1} hAlign="end">
                    <ToneText value={seg.strategy}>{formatChangeRate(seg.strategy)}</ToneText>
                    {seg.strategy > base && <Text type="supporting">▲ 초과</Text>}
                  </HStack>
                )
              },
            })),
            { key: 'baseline', header: 'baseline', align: 'end' as const, renderCell: (r: { i: number }) => <ToneText value={BASELINE_PERF.segments[r.i].baseline}>{formatChangeRate(BASELINE_PERF.segments[r.i].baseline)}</ToneText> },
          ]}
        />
      </Area>

      <Area title="복제 계좌" rows={3}>
        <Grid columns={{ minWidth: 300 }} gap={3}>
          {CLONE_ACCOUNTS.map((c) => (
            <Card key={c.id} padding={3}>
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" gap={2}>
                  <Text weight="semibold">{c.name}</Text>
                  <ModeToken mode={c.mode} />
                </HStack>
                <Text type="supporting">출처: {c.sourceType === 'MINE' ? '내 전략' : c.sourceOwner} · 원본 전략: {c.sourceStrategyName}</Text>
                <HStack gap={4} wrap="wrap">
                  <VStack gap={0.5}><Text type="supporting">시작일</Text><Num>{c.startedAt}</Num></VStack>
                  <VStack gap={0.5}><Text type="supporting">현재 평가금액</Text><Num weight="semibold">{formatKRW(c.currentEquity)}</Num></VStack>
                  <VStack gap={0.5}><Text type="supporting">누적수익률</Text><ToneText value={c.perf.stats.cumReturn} weight="semibold">{formatChangeRate(c.perf.stats.cumReturn)}</ToneText></VStack>
                </HStack>
                {c.sourceType === 'COPIED' && <Text type="supporting">복제본이며 원본과 독립된 별도 계좌에서 운영됩니다</Text>}
                <Button size="sm" label="복제 설정 보기" isDisabled />
              </VStack>
            </Card>
          ))}
        </Grid>
      </Area>

      <Area title="전략 버전별 성과" rows={2} padded={false}>
        <Collapsible trigger={<Text weight="semibold">내부 전략 {STRATEGY_PERFORMANCE.length}개 보기</Text>}>
          <Table<Row<PerfSeries>>
            density="compact"
            data={asRows(STRATEGY_PERFORMANCE)}
            idKey="id"
            columns={[
              { key: 'name', header: '전략명' },
              { key: 'version', header: '버전', renderCell: (r) => `v${STRATEGIES.find((s) => s.id === r.id)?.version}` },
              { key: 'approval', header: '승인 상태', align: 'center', renderCell: (r) => { const s = STRATEGIES.find((x) => x.id === r.id)!; return <HStack gap={1}><ApprovalToken status={s.approval} />{s.approval !== 'OPERATING' && <OrderableToken approval={s.approval} engine={s.engine} />}</HStack> } },
              { key: 'basis', header: '기준', align: 'center', renderCell: (r) => <Token size="sm" color={r.basis === 'BACKTEST' ? 'orange' : 'green'} label={r.basis === 'BACKTEST' ? '백테스트' : '실시간 모의'} /> },
              { key: 'cum', header: '누적수익률', align: 'end', renderCell: (r) => <ToneText value={r.stats.cumReturn}>{formatChangeRate(r.stats.cumReturn)}</ToneText> },
              { key: 'mdd', header: 'MDD', align: 'end', renderCell: (r) => <Num>{formatPercent(r.stats.mdd)}</Num> },
              { key: 'sharpe', header: '샤프', align: 'end', renderCell: (r) => <Num>{formatRatio(r.stats.sharpe)}</Num> },
              { key: 'win', header: '승률', align: 'end', renderCell: (r) => <Num>{formatPercent(r.stats.winRate)}</Num> },
              { key: 'payoff', header: '손익비', align: 'end', renderCell: (r) => <Num>{formatRatio(r.stats.payoffRatio)}</Num> },
            ]}
          />
        </Collapsible>
      </Area>
    </VStack>
  )
}
