import { useMemo, useState } from 'react'
import { Banner } from '@astryxdesign/core/Banner'
import { Grid } from '@astryxdesign/core/Grid'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Table } from '@astryxdesign/core/Table'
import { Token } from '@astryxdesign/core/Token'
import { getEquitySeries, getPortfolioAnalysis, getStock, type Contribution, type PeriodReturn, type SectorWeight } from '../shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatSignedKRW } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, KpiCard, Num, ToneText } from '../ui/common'
import { HoverLine, Legend, LineChart, type LineHover, type LineSpec } from '../ui/charts'
import { asRows, rowSelectPlugin, useSort, type Row } from '../ui/table'

const RISK_INFO = {
  beta: '시장(KOSPI) 대비 민감도. 1보다 크면 시장보다 크게 움직입니다.',
  var: '95% 신뢰수준에서 하루 동안 예상되는 최대 손실 금액입니다.',
  top1: '평가금액 기준 최대 보유 종목이 차지하는 비중입니다.',
  top3: '평가금액 기준 상위 3개 종목이 차지하는 비중입니다.',
  vol: '일간 수익률 표준편차를 연환산한 값입니다.',
  mdd: '고점 대비 최대 하락폭입니다.',
}

export function PortfolioScreen() {
  const { accountId, nav, demo, refreshTick } = useApp()
  const pa = useMemo(() => getPortfolioAnalysis(accountId), [accountId, refreshTick])
  const [range, setRange] = useState('90')
  const [hover, setHover] = useState<LineHover | null>(null)
  const [sector, setSector] = useState<string | null>(null)
  const series = useMemo(() => getEquitySeries(accountId).slice(-Number(range)), [accountId, range])
  const partial = demo === 'error'
  const lines = useMemo<LineSpec[]>(() => {
    const l: LineSpec[] = [{ id: 'pf', name: '포트폴리오', color: '--color-data-categorical-blue', data: series.map((p) => ({ time: p.date, value: p.cumReturn })), format: (v) => formatChangeRate(v) }]
    if (!partial) l.push({ id: 'kp', name: 'KOSPI', color: '--color-data-categorical-orange', data: series.map((p) => ({ time: p.date, value: p.kospiCumReturn })), format: (v) => formatChangeRate(v) })
    return l
  }, [series, partial])

  const sectorSort = useSort<SectorWeight>('value', 'descending', { sector: (r) => r.sector, value: (r) => r.value, weight: (r) => r.weight })
  const contribSort = useSort<Contribution>('pnl', 'descending', { name: (r) => r.name, pnl: (r) => r.pnl, pnlRate: (r) => r.pnlRate, share: (r) => r.share })
  const contribs = useMemo(() => pa.contributions.filter((c) => !sector || getStock(c.code).sector === sector), [pa, sector])
  const maxAbs = Math.max(1, ...pa.contributions.map((c) => Math.abs(c.pnl)))
  const sectorPlugin = useMemo(() => rowSelectPlugin<Row<SectorWeight>>(sector, (r) => r.sector, (r) => setSector((cur) => (cur === r.sector ? null : r.sector))), [sector])
  const contribPlugin = useMemo(() => rowSelectPlugin<Row<Contribution>>(null, (r) => r.code, (r) => nav('chart', { code: r.code })), [nav])

  return (
    <VStack gap={4} padding={4}>
      <Area title="요약" rows={2}>
        <Grid columns={{ minWidth: 180 }} gap={3}>
          <KpiCard label="총자산" value={formatKRW(pa.totalEquity)} />
          <KpiCard label="투자금액" value={formatKRW(pa.investedValue)} />
          <KpiCard label="현금" value={formatKRW(pa.cash)} />
          <KpiCard label="총 손익" value={formatSignedKRW(pa.totalPnl)} sub={formatChangeRate(pa.totalPnlRate)} subValue={pa.totalPnl} />
          <KpiCard label="포지션 수" value={`${pa.contributions.length}개`} />
        </Grid>
      </Area>

      <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-4 max-xl:grid-cols-1">
        <Area
          title="자산 추이"
          subtitle="90일 누적수익률 (포트폴리오 vs KOSPI)"
          rows={6}
          override={demo === 'error' ? 'normal' : undefined}
          extra={
            <SegmentedControl size="sm" label="기간" value={range} onChange={setRange}>
              <SegmentedControlItem value="22" label="1개월" />
              <SegmentedControlItem value="90" label="3개월" />
            </SegmentedControl>
          }
        >
          <VStack gap={2}>
            {partial && <Banner status="warning" title="벤치마크 데이터 없음" description="KOSPI 비교선을 표시할 수 없어 포트폴리오 선만 보여 줍니다." />}
            <HStack hAlign="between" wrap="wrap" gap={2}>
              <Legend items={lines.map((l) => ({ name: l.name, token: l.color }))} />
              <HoverLine hover={hover} />
            </HStack>
            <LineChart lines={lines} height={260} onHover={setHover} />
          </VStack>
        </Area>
        <Area title="기간 수익률" rows={4} padded={false}>
          <Table<Row<PeriodReturn>>
            density="compact"
            data={asRows(pa.periodReturns)}
            idKey="label"
            columns={[
              { key: 'label', header: '기간' },
              { key: 'portfolio', header: '포트폴리오', align: 'end', renderCell: (r) => <ToneText value={r.portfolio}>{formatChangeRate(r.portfolio)}</ToneText> },
              { key: 'kospi', header: 'KOSPI', align: 'end', renderCell: (r) => <ToneText value={r.kospi}>{formatChangeRate(r.kospi)}</ToneText> },
              {
                key: 'excess',
                header: '초과수익',
                align: 'end',
                renderCell: (r) => {
                  const ex = Math.round((r.portfolio - r.kospi) * 100) / 100
                  return <ToneText value={ex}>{`${ex > 0 ? '+' : ''}${ex.toFixed(2)}%p`}</ToneText>
                },
              },
            ]}
          />
        </Area>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
        <Area title="섹터 비중" subtitle="행을 클릭하면 아래 표를 필터" rows={5} padded={false}>
          <Table<Row<SectorWeight>>
            density="compact"
            data={asRows(sectorSort.apply(pa.sectors))}
            idKey="sector"
            plugins={{ sortable: sectorSort.plugin, select: sectorPlugin }}
            columns={[
              { key: 'sector', header: '섹터', sortable: true },
              { key: 'value', header: '평가금액', align: 'end', sortable: true, renderCell: (r) => <Num>{formatKRW(r.value)}</Num> },
              {
                key: 'weight',
                header: '비중',
                align: 'end',
                sortable: true,
                renderCell: (r) => (
                  <VStack gap={0.5} hAlign="end">
                    <Num>{formatPercent(r.weight)}</Num>
                    <div className="w-24">
                      <ProgressBar label={`${r.sector} 비중`} isLabelHidden value={r.weight} max={100} variant={r.sector === '현금' ? 'neutral' : 'accent'} />
                    </div>
                  </VStack>
                ),
              },
            ]}
          />
        </Area>
        <Area
          title="종목 기여도"
          rows={5}
          padded={false}
          isEmpty={contribs.length === 0}
          emptyText="표시할 종목이 없습니다"
          subtitle="행을 클릭하면 차트로 이동"
          extra={sector ? <Token size="sm" color="blue" label={`섹터: ${sector}`} onRemove={() => setSector(null)} /> : undefined}
        >
          <Table<Row<Contribution>>
            density="compact"
            data={asRows(contribSort.apply(contribs))}
            idKey="code"
            plugins={{ sortable: contribSort.plugin, select: contribPlugin }}
            columns={[
              { key: 'name', header: '종목', sortable: true },
              { key: 'pnl', header: '손익', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.pnl}>{formatSignedKRW(r.pnl)}</ToneText> },
              { key: 'pnlRate', header: '수익률', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.pnlRate}>{formatChangeRate(r.pnlRate)}</ToneText> },
              {
                key: 'share',
                header: '기여 비중',
                align: 'end',
                sortable: true,
                renderCell: (r) => (
                  <VStack gap={0.5} hAlign="end">
                    <Num>{formatPercent(r.share)}</Num>
                    <div className="w-24">
                      <ProgressBar label={`${r.name} 손익 크기`} isLabelHidden value={Math.abs(r.pnl)} max={maxAbs} variant={r.pnl >= 0 ? 'error' : 'accent'} />
                    </div>
                  </VStack>
                ),
              },
            ]}
          />
        </Area>
      </div>

      <VStack gap={2}>
        {pa.risk.top1Weight >= 25 && demo === 'normal' && (
          <Banner status="warning" title="종목 집중도 경고" description={`상위 1종목 비중이 ${formatPercent(pa.risk.top1Weight)}로 한도(25%) 이상입니다.`} />
        )}
        <Area title="위험 지표" rows={2}>
          <Grid columns={{ minWidth: 190 }} gap={3}>
            <KpiCard label="포트폴리오 베타" value={pa.risk.beta.toFixed(2)} info={RISK_INFO.beta} />
            <KpiCard label="1일 VaR 95%" value={formatKRW(pa.risk.var95OneDay)} sub={`총자산 대비 ${formatPercent(pa.risk.var95Rate)}`} info={RISK_INFO.var} />
            <KpiCard label="상위 1종목 집중도" value={formatPercent(pa.risk.top1Weight)} info={RISK_INFO.top1} />
            <KpiCard label="상위 3종목 집중도" value={formatPercent(pa.risk.top3Weight)} info={RISK_INFO.top3} />
            <KpiCard label="연환산 변동성" value={formatPercent(pa.risk.volatilityAnnual)} info={RISK_INFO.vol} />
            <KpiCard label="최대낙폭 MDD" value={formatPercent(pa.risk.maxDrawdown)} info={RISK_INFO.mdd} />
          </Grid>
        </Area>
      </VStack>
    </VStack>
  )
}
