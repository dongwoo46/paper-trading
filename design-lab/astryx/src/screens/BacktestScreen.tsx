import { useMemo, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Collapsible } from '@astryxdesign/core/Collapsible'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Grid } from '@astryxdesign/core/Grid'
import { InfoTip } from '@astryxdesign/core/InfoTip'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Tab, TabList } from '@astryxdesign/core/TabList'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { Token } from '@astryxdesign/core/Token'
import { BACKTEST, type BacktestTrade, type FactorExposure, type HeatmapRow } from '../shared/data'
import { formatInt, formatKRW, formatPercent, formatRatio, tone } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, KpiCard, Num, ToneText, toneClass } from '../ui/common'
import { HoverLine, Legend, LineChart, type LineHover, type LineSpec } from '../ui/charts'
import { asRows, useSort, type Row } from '../ui/table'

const B = BACKTEST
const RISK_DESC: Record<string, string> = {
  sharpe: '변동성 한 단위당 초과수익',
  sortino: '하방 변동성 한 단위당 초과수익',
  calmar: '연수익률 ÷ 최대낙폭',
  mdd: '고점 대비 최대 하락폭',
  volatility: '일간 수익률의 연환산 표준편차',
  downside: '목표수익률 미만 수익률의 표준편차',
  var95: '95% 신뢰수준 일간 최대 예상 손실',
}
const fp = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)}%`

/** 히트맵 셀 배경: 상승=error(빨강), 하락=info(파랑) 시맨틱 토큰을 투명도로 섞어 강도를 표현 */
function heat(v: number | null): string | undefined {
  if (v === null) return undefined
  const a = Math.min(60, Math.round((Math.abs(v) / 12) * 60) + 6)
  return `color-mix(in srgb, var(${v >= 0 ? '--color-error' : '--color-info'}) ${a}%, transparent)`
}

function CenterBar({ value, max }: { value: number; max: number }) {
  const w = Math.min(50, (Math.abs(value) / max) * 50)
  return (
    <div className="relative h-2 w-28 rounded-full" style={{ background: 'var(--color-track)' }}>
      <div className="absolute top-0 h-2 rounded-full" style={{ width: `${w}%`, left: value >= 0 ? '50%' : `${50 - w}%`, background: value >= 0 ? 'var(--color-error)' : 'var(--color-info)' }} />
      <div className="absolute left-1/2 top-[-2px] h-3 w-px" style={{ background: 'var(--color-border-emphasized)' }} />
    </div>
  )
}

export function BacktestScreen() {
  const { demo, setDemo } = useApp()
  const [tab, setTab] = useState('perf')
  const [range, setRange] = useState('all')
  const [hover, setHover] = useState<LineHover | null>(null)
  const [tradeFilter, setTradeFilter] = useState('all')
  const n = range === '6m' ? 126 : range === '1y' ? 252 : B.curve.length
  const curve = useMemo(() => B.curve.slice(-n), [n])
  const dd = useMemo(() => B.drawdown.slice(-n), [n])
  const lines = useMemo<LineSpec[]>(
    () => [
      { id: 's', name: '전략', color: '--color-data-categorical-blue', data: curve.map((p) => ({ time: p.date, value: p.strategy })), format: formatInt },
      { id: 'b', name: '벤치마크', color: '--color-data-categorical-orange', data: curve.map((p) => ({ time: p.date, value: p.benchmark })), format: formatInt },
    ],
    [curve],
  )
  const ddLines = useMemo<LineSpec[]>(() => [{ id: 'dd', name: '드로다운', color: '--color-data-categorical-blue', area: true, data: dd.map((p) => ({ time: p.date, value: p.drawdown })), format: (v) => formatPercent(v) }], [dd])
  const worst = useMemo(() => dd.reduce((a, p) => (p.drawdown < a.drawdown ? p : a), dd[0]), [dd])
  const markers = useMemo(() => [{ time: worst.date, text: `MDD ${formatPercent(worst.drawdown)}` }], [worst])
  const tradeSort = useSort<BacktestTrade>('pnlRate', 'descending', { pnlRate: (r) => r.pnlRate, holdDays: (r) => r.holdDays })
  const trades = tradeSort.apply(B.trades.filter((t) => tradeFilter === 'all' || (tradeFilter === 'win' ? t.pnlRate > 0 : t.pnlRate <= 0)))

  if (demo === 'empty') {
    return (
      <VStack padding={4}>
        <EmptyState title="실행된 백테스트가 없습니다" actions={<Button variant="primary" label="백테스트 실행" onClick={() => setDemo('normal')} />} />
      </VStack>
    )
  }
  const s = B.summary
  const r = B.returns
  const t = B.tradeStats
  const rm = B.riskMetrics
  const maxExp = Math.max(...B.factors.map((f) => Math.abs(f.exposure)))

  return (
    <VStack gap={4} padding={4}>
      <TabList value={tab} onChange={setTab} hasDivider>
        <Tab value="perf" label="성과" />
        <Tab value="risk" label="위험·통계" />
        <Tab value="factor" label="팩터·설정" />
      </TabList>

      {tab === 'perf' && (
        <>
          <Area title="전략 요약" rows={2} extra={<Button size="sm" label="리포트 내보내기" />}>
            <VStack gap={2}>
              <Text type="large" weight="semibold">{s.name}</Text>
              <Text type="supporting">백테스트 결과이며 승인 전 전략은 주문 불가</Text>
              <MetadataList orientation="horizontal">
                <MetadataListItem label="유니버스">{s.universe}</MetadataListItem>
                <MetadataListItem label="기간">{s.period.from} ~ {s.period.to}</MetadataListItem>
                <MetadataListItem label="초기자본">{formatKRW(s.initialCapital)}</MetadataListItem>
                <MetadataListItem label="최종자본">{formatKRW(s.finalCapital)}</MetadataListItem>
                <MetadataListItem label="벤치마크">{s.benchmark}</MetadataListItem>
                <MetadataListItem label="리밸런싱">{s.rebalance}</MetadataListItem>
                <MetadataListItem label="비용 모델">{s.feeModel}</MetadataListItem>
              </MetadataList>
            </VStack>
          </Area>
          <Area title="핵심 지표" rows={2}>
            <Grid columns={{ minWidth: 170 }} gap={3}>
              <KpiCard label="총수익률" value={<span className={toneClass(tone(r.total))}>{fp(r.total)}</span>} />
              <KpiCard label="CAGR" value={<span className={toneClass(tone(r.cagr))}>{fp(r.cagr)}</span>} />
              <KpiCard label="벤치마크 수익률" value={<span className={toneClass(tone(r.benchmarkTotal))}>{fp(r.benchmarkTotal)}</span>} />
              <KpiCard label="초과수익" value={<span className={toneClass(tone(r.excess))}>{`${r.excess > 0 ? '+' : ''}${r.excess.toFixed(2)}%p`}</span>} />
              <KpiCard label="알파(연)" value={<span className={toneClass(tone(r.alpha))}>{fp(r.alpha)}</span>} />
              <KpiCard label="베타" value={formatRatio(r.beta)} />
            </Grid>
          </Area>
          <Area
            title="누적수익 vs 벤치마크"
            rows={6}
            extra={
              <SegmentedControl size="sm" label="기간" value={range} onChange={setRange}>
                <SegmentedControlItem value="6m" label="6개월" />
                <SegmentedControlItem value="1y" label="1년" />
                <SegmentedControlItem value="all" label="전체" />
              </SegmentedControl>
            }
          >
            <VStack gap={2}>
              <HStack hAlign="between" wrap="wrap" gap={2}>
                <Legend items={[{ name: '전략', token: '--color-data-categorical-blue' }, { name: '벤치마크', token: '--color-data-categorical-orange' }]} />
                <HoverLine hover={hover} />
              </HStack>
              <LineChart lines={lines} height={300} onHover={setHover} />
            </VStack>
          </Area>
          <Area title="드로다운" subtitle={`최대낙폭 ${formatPercent(worst.drawdown)} (${worst.date})`} rows={4}>
            <LineChart lines={ddLines} height={180} markers={markers} />
          </Area>
          <Area title="월별 수익률" rows={4} padded={false}>
            <Table<Row<HeatmapRow>>
              density="compact"
              dividers="none"
              data={asRows(B.heatmap)}
              idKey="year"
              columns={[
                { key: 'year', header: '연도' },
                ...Array.from({ length: 12 }, (_, i) => ({
                  key: `m${i + 1}`,
                  header: `${i + 1}월`,
                  align: 'end' as const,
                  renderCell: (r: Row<HeatmapRow>) => {
                    const v = r.months[i]
                    return (
                      <div className="rounded-sm px-2 py-1 text-right" style={{ background: heat(v) }}>
                        <ToneText value={v ?? 0}>{v === null ? '-' : fp(v)}</ToneText>
                      </div>
                    )
                  },
                })),
                { key: 'total', header: '연간', align: 'end' as const, renderCell: (r: Row<HeatmapRow>) => <ToneText value={r.total} weight="bold">{fp(r.total)}</ToneText> },
              ]}
            />
            <HStack gap={2} paddingInline={4} paddingBlock={3} vAlign="center">
              <Text type="supporting">범례</Text>
              {[-12, -6, -2, 2, 6, 12].map((v) => (
                <span key={v} className="inline-block h-4 w-8 rounded-sm" style={{ background: heat(v) }} title={fp(v)} />
              ))}
              <Text type="supporting">하락 큼 ~ 상승 큼</Text>
            </HStack>
          </Area>
        </>
      )}

      {tab === 'risk' && (
        <>
          <Area title="거래 통계" rows={3}>
            <VStack gap={3}>
              <Grid columns={{ minWidth: 150 }} gap={3}>
                <KpiCard label="거래 수" value={formatInt(t.count)} />
                <KpiCard label="승률" value={formatPercent(t.winRate)} />
                <KpiCard label="손익비" value={formatRatio(t.payoffRatio)} />
                <KpiCard label="프로핏 팩터" value={formatRatio(t.profitFactor)} />
                <KpiCard label="평균 수익" value={<span className={toneClass('up')}>{fp(t.avgWin)}</span>} />
                <KpiCard label="평균 손실" value={<span className={toneClass('down')}>{fp(t.avgLoss)}</span>} />
                <KpiCard label="평균 보유일" value={`${t.avgHoldDays.toFixed(1)}일`} />
                <KpiCard label="최대 수익" value={<span className={toneClass('up')}>{fp(t.maxWin)}</span>} />
                <KpiCard label="최대 손실" value={<span className={toneClass('down')}>{fp(t.maxLoss)}</span>} />
                <KpiCard label="최대 연속 손실" value={`${t.maxConsecutiveLosses}회`} />
              </Grid>
              <VStack gap={1}>
                <HStack hAlign="between">
                  <Text type="supporting">승 {formatPercent(t.winRate)}</Text>
                  <Text type="supporting">패 {formatPercent(100 - t.winRate)}</Text>
                </HStack>
                <ProgressBar label="승 대 패 비율" isLabelHidden value={t.winRate} max={100} variant="error" />
              </VStack>
            </VStack>
          </Area>
          <Area title="위험 지표" rows={4} padded={false}>
            <Table
              density="compact"
              data={[
                { k: 'sharpe', name: '샤프', value: formatRatio(rm.sharpe) },
                { k: 'sortino', name: '소르티노', value: formatRatio(rm.sortino) },
                { k: 'calmar', name: '칼마', value: formatRatio(rm.calmar) },
                { k: 'mdd', name: 'MDD(%)', value: formatPercent(rm.mdd) },
                { k: 'volatility', name: '연 변동성(%)', value: formatPercent(rm.volatility) },
                { k: 'downside', name: '하방편차(%)', value: formatPercent(rm.downsideDeviation) },
                { k: 'var95', name: '일간 VaR 95%(%)', value: formatPercent(rm.var95) },
              ]}
              idKey="k"
              columns={[
                { key: 'name', header: '항목' },
                { key: 'value', header: '값', align: 'end', renderCell: (r) => <Num weight="semibold">{r.value as string}</Num> },
                { key: 'desc', header: '설명', renderCell: (r) => <Text type="supporting">{RISK_DESC[r.k as string]}</Text> },
              ]}
            />
          </Area>
          <Area title="개별 거래" rows={3} padded={false}>
            <Collapsible trigger={<Text weight="semibold">개별 거래 {B.trades.length}건</Text>} defaultIsOpen={false}>
              <VStack gap={2}>
                <HStack paddingInline={4}>
                  <SegmentedControl size="sm" label="승패 필터" value={tradeFilter} onChange={setTradeFilter}>
                    <SegmentedControlItem value="all" label="전체" />
                    <SegmentedControlItem value="win" label="승" />
                    <SegmentedControlItem value="loss" label="패" />
                  </SegmentedControl>
                </HStack>
                <div className="max-h-96 overflow-auto">
                  <Table<Row<BacktestTrade>>
                    density="compact"
                    data={asRows(trades)}
                    idKey="id"
                    plugins={{ sortable: tradeSort.plugin }}
                    columns={[
                      { key: 'id', header: '번호', align: 'end' },
                      { key: 'name', header: '종목' },
                      { key: 'entryDate', header: '진입일' },
                      { key: 'exitDate', header: '청산일' },
                      { key: 'holdDays', header: '보유일', align: 'end', sortable: true },
                      { key: 'pnlRate', header: '수익률(%)', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.pnlRate}>{fp(r.pnlRate)}</ToneText> },
                    ]}
                  />
                </div>
              </VStack>
            </Collapsible>
          </Area>
        </>
      )}

      {tab === 'factor' && (
        <>
          <Area title="팩터 노출" rows={4} padded={false} extra={<InfoTip content="|t| ≥ 2 이면 통계적으로 유의한 노출로 표시합니다." label="유의 기준" />}>
            <Table<Row<FactorExposure>>
              density="compact"
              data={asRows(B.factors)}
              idKey="factor"
              columns={[
                { key: 'factor', header: '팩터', renderCell: (r) => <HStack gap={1}><Text>{r.factor}</Text>{Math.abs(r.tStat) >= 2 && <Token size="sm" color="green" label="유의" />}</HStack> },
                {
                  key: 'exposure',
                  header: '노출도',
                  align: 'end',
                  renderCell: (r) => (
                    <HStack gap={2} hAlign="end" vAlign="center">
                      <CenterBar value={r.exposure} max={maxExp} />
                      <Num>{`${r.exposure > 0 ? '+' : ''}${r.exposure.toFixed(2)}`}</Num>
                    </HStack>
                  ),
                },
                { key: 'tStat', header: 't값', align: 'end', renderCell: (r) => <Num>{r.tStat.toFixed(2)}</Num> },
                { key: 'contribution', header: '기여(%p)', align: 'end', renderCell: (r) => <ToneText value={r.contribution}>{`${r.contribution > 0 ? '+' : ''}${r.contribution.toFixed(2)}%p`}</ToneText> },
              ]}
            />
          </Area>
          <Area title="파라미터" rows={4} padded={false}>
            <Table
              density="compact"
              data={asRows(B.params)}
              idKey="name"
              columns={[
                { key: 'name', header: '이름' },
                { key: 'value', header: '값', align: 'end', renderCell: (r) => <Num>{r.value as string}</Num> },
                { key: 'range', header: '범위', align: 'end', renderCell: (r) => <Num>{r.range as string}</Num> },
                { key: 'description', header: '설명', renderCell: (r) => <Text type="supporting">{r.description as string}</Text> },
              ]}
            />
          </Area>
        </>
      )}
    </VStack>
  )
}
