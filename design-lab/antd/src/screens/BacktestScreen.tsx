import { useMemo, useState } from 'react'
import { Alert, App as AntApp, Button, Card, Col, Collapse, Descriptions, Empty, Progress, Row, Segmented, Space, Table, Tabs, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { BACKTEST, type BacktestParam, type BacktestTrade, type FactorExposure, type HeatmapRow } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatRatio, formatSignedKRW } from '../shared/format'
import { Kpi, Region, Tx } from '../ui/common'
import { MultiLine, type SeriesDef } from '../ui/charts'
import { useSeriesColors } from '../ui/chartkit'
import { useApp, useTones } from '../ui/ctx'

const B = BACKTEST
const PERIODS = { '6개월': 6, '1년': 12, '전체': 0 } as const
const sgn = (v: number, d = 2) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`
const RISK_DESC: Record<string, string> = {
  sharpe: '변동성 1단위당 초과수익', sortino: '하방 변동성 1단위당 초과수익', calmar: 'CAGR ÷ 최대낙폭', mdd: '고점 대비 최대 하락폭',
  volatility: '일간 수익률 표준편차의 연환산', downsideDeviation: '목표 수익 미만 구간의 편차', var95: '95% 신뢰수준 하루 최대 예상 손실',
}

export default function BacktestScreen() {
  const { demo } = useApp()
  const { message } = AntApp.useApp()
  const c = useSeriesColors()
  const { color } = useTones()
  const [period, setPeriod] = useState<keyof typeof PERIODS>('전체')
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL')
  const [exporting, setExporting] = useState(false)

  const cutoff = useMemo(() => (PERIODS[period] === 0 ? '' : dayjs(B.curve[B.curve.length - 1].date).subtract(PERIODS[period], 'month').format('YYYY-MM-DD')), [period])
  const curve = useMemo(() => B.curve.filter((p) => p.date >= cutoff), [cutoff])
  const dd = useMemo(() => B.drawdown.filter((p) => p.date >= cutoff), [cutoff])
  const mdd = dd.reduce((m, p) => (p.drawdown < m.drawdown ? p : m), dd[0])
  const curveSeries = useMemo<SeriesDef[]>(() => [
    { name: '전략', color: c.primary, data: curve.map((p) => ({ time: p.date, value: p.strategy })), fmt: formatKRW },
    { name: '벤치마크', color: c.warn, data: curve.map((p) => ({ time: p.date, value: p.benchmark })), fmt: formatKRW },
    { name: '차이', color: c.text, ghost: true, data: curve.map((p) => ({ time: p.date, value: p.strategy - p.benchmark })), fmt: formatSignedKRW },
  ], [curve, c])
  const ddSeries = useMemo<SeriesDef[]>(() => [
    { name: '드로다운', color: c.down, kind: 'area', invert: true, data: dd.map((p) => ({ time: p.date, value: p.drawdown })), fmt: (v) => formatChangeRate(v), marker: { time: mdd.date, text: `MDD ${mdd.drawdown.toFixed(2)}%` } },
  ], [dd, c, mdd])

  if (demo === 'empty') {
    return <Card><Empty description="실행된 백테스트가 없습니다"><Button type="primary">백테스트 실행</Button></Empty></Card>
  }

  const maxAbs = Math.max(...B.heatmap.flatMap((r) => r.months.filter((m): m is number => m !== null).map(Math.abs)), 1)
  const heat = (v: number | null) => (v === null ? {} : { style: { background: `color-mix(in srgb, ${v >= 0 ? color.up : color.down} ${Math.round(Math.min(1, Math.abs(v) / maxAbs) * 55)}%, transparent)` } })
  const heatCols: TableColumnsType<HeatmapRow> = [
    { title: '연도', dataIndex: 'year', width: 70 },
    ...Array.from({ length: 12 }, (_, i) => ({
      title: `${i + 1}월`, key: `m${i}`, align: 'right' as const, width: 72,
      onCell: (r: HeatmapRow) => heat(r.months[i]),
      render: (_: unknown, r: HeatmapRow) => (r.months[i] === null ? '-' : <Tx v={r.months[i]!}>{sgn(r.months[i]!)}%</Tx>),
    })),
    { title: '연간', dataIndex: 'total', align: 'right', width: 90, fixed: 'right', onCell: (r) => heat(r.total), render: (v: number) => <Tx v={v} strong>{sgn(v)}%</Tx> },
  ]
  const factorMax = Math.max(...B.factors.map((f) => Math.abs(f.exposure)), 0.01)
  const factorCols: TableColumnsType<FactorExposure> = [
    { title: '팩터', dataIndex: 'factor', render: (v: string, f) => <Space>{v}{Math.abs(f.tStat) >= 2 && <Tag color="gold" style={{ marginInlineEnd: 0 }}>유의</Tag>}</Space> },
    { title: '노출도', dataIndex: 'exposure', align: 'right', render: (v: number) => (
      <div className="flex items-center justify-end gap-2">
        <div className="relative" style={{ width: 120, height: 8 }}>
          <div className="absolute top-0 h-full" style={{ left: '50%', width: 1, background: color.flat }} />
          <div className="absolute top-0 h-full" style={{ background: v >= 0 ? color.up : color.down, width: `${(Math.abs(v) / factorMax) * 50}%`, left: v >= 0 ? '50%' : `${50 - (Math.abs(v) / factorMax) * 50}%` }} />
        </div>
        <span style={{ minWidth: 48 }}>{sgn(v)}</span>
      </div>) },
    { title: 't값', dataIndex: 'tStat', align: 'right', render: (v: number) => v.toFixed(2) },
    { title: '기여(%p)', dataIndex: 'contribution', align: 'right', render: (v: number) => <Tx v={v}>{sgn(v)}%p</Tx> },
  ]
  const paramCols: TableColumnsType<BacktestParam> = [
    { title: '이름', dataIndex: 'name' }, { title: '값', dataIndex: 'value', align: 'right' }, { title: '범위', dataIndex: 'range', align: 'right' }, { title: '설명', dataIndex: 'description' },
  ]
  const tradeRows = B.trades.filter((t) => tradeFilter === 'ALL' || (tradeFilter === 'WIN' ? t.pnlRate > 0 : t.pnlRate <= 0))
  const tradeCols: TableColumnsType<BacktestTrade> = [
    { title: '번호', dataIndex: 'id', width: 70 }, { title: '종목', dataIndex: 'name' }, { title: '진입일', dataIndex: 'entryDate' }, { title: '청산일', dataIndex: 'exitDate' },
    { title: '보유일', dataIndex: 'holdDays', align: 'right', sorter: (a, b) => a.holdDays - b.holdDays, render: (v: number) => `${v}일` },
    { title: '수익률(%)', dataIndex: 'pnlRate', align: 'right', sorter: (a, b) => a.pnlRate - b.pnlRate, render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
  ]
  const riskRows = [
    { k: 'sharpe', n: '샤프', v: formatRatio(B.riskMetrics.sharpe) }, { k: 'sortino', n: '소르티노', v: formatRatio(B.riskMetrics.sortino) }, { k: 'calmar', n: '칼마', v: formatRatio(B.riskMetrics.calmar) },
    { k: 'mdd', n: 'MDD(%)', v: formatPercent(B.riskMetrics.mdd) }, { k: 'volatility', n: '연 변동성(%)', v: formatPercent(B.riskMetrics.volatility) },
    { k: 'downsideDeviation', n: '하방편차(%)', v: formatPercent(B.riskMetrics.downsideDeviation) }, { k: 'var95', n: '일간 VaR 95%(%)', v: formatPercent(B.riskMetrics.var95) },
  ]
  const s = B.summary, t = B.tradeStats, r = B.returns
  const exportReport = () => { setExporting(true); setTimeout(() => { setExporting(false); message.success('리포트를 내보냈습니다') }, 1200) }

  const perf = (
    <div className="flex flex-col gap-3">
      <Region title={s.name} extra={<Button size="small" icon={<DownloadOutlined />} loading={exporting} onClick={exportReport}>리포트 내보내기</Button>}>
        <Descriptions size="small" column={{ xs: 1, md: 2, xl: 4 }} items={[
          { key: 'u', label: '유니버스', children: s.universe }, { key: 'p', label: '기간', children: `${s.period.from} ~ ${s.period.to}` },
          { key: 'i', label: '초기자본', children: formatKRW(s.initialCapital) }, { key: 'f', label: '최종자본', children: <strong>{formatKRW(s.finalCapital)}</strong> },
          { key: 'b', label: '벤치마크', children: s.benchmark }, { key: 'r', label: '리밸런싱', children: s.rebalance }, { key: 'c', label: '비용 모델', span: 2, children: s.feeModel },
        ]} />
        <Typography.Text type="secondary" className="text-xs">백테스트 결과이며 승인 전 전략은 주문 불가</Typography.Text>
      </Region>
      <Region title="핵심 지표" rows={2}>
        <Row gutter={[16, 8]}>
          <Col xs={12} md={8} xl={4}><Kpi title="총수익률"><Tx v={r.total}>{formatChangeRate(r.total)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="CAGR"><Tx v={r.cagr}>{formatChangeRate(r.cagr)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="벤치마크 수익률"><Tx v={r.benchmarkTotal}>{formatChangeRate(r.benchmarkTotal)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="초과수익"><Tx v={r.excess}>{sgn(r.excess)}%p</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="알파(연, %)"><Tx v={r.alpha}>{formatChangeRate(r.alpha)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="베타">{formatRatio(r.beta)}</Kpi></Col>
        </Row>
      </Region>
      <Region title="누적수익 vs 벤치마크" extra={<Segmented size="small" value={period} onChange={(v) => setPeriod(v as keyof typeof PERIODS)} options={Object.keys(PERIODS)} />}>
        <MultiLine series={curveSeries} height={260} />
      </Region>
      <Region title="드로다운" extra={<Typography.Text>MDD <Tx t="down" strong>{formatChangeRate(mdd.drawdown)}</Tx> <Typography.Text type="secondary">({mdd.date})</Typography.Text></Typography.Text>}>
        <MultiLine series={ddSeries} height={160} />
      </Region>
      <Region title="월별 수익률 히트맵" extra={
        <span className="flex items-center gap-1 text-xs"><Typography.Text type="secondary">손실 큼</Typography.Text>
          {[-1, -0.5, 0, 0.5, 1].map((x) => <i key={x} style={{ width: 18, height: 10, display: 'inline-block', background: x === 0 ? 'transparent' : `color-mix(in srgb, ${x > 0 ? color.up : color.down} ${Math.abs(x) * 55}%, transparent)`, border: x === 0 ? `1px solid ${color.flat}` : undefined }} />)}
          <Typography.Text type="secondary">이익 큼</Typography.Text></span>}>
        <Table size="small" rowKey="year" pagination={false} columns={heatCols} dataSource={B.heatmap} scroll={{ x: 1000 }} />
      </Region>
    </div>
  )
  const risk = (
    <div className="flex flex-col gap-3">
      <Region title="거래 통계" rows={3}>
        <Row gutter={[16, 12]}>
          {[
            ['거래 수', `${formatInt(t.count)}회`], ['승률', formatPercent(t.winRate)], ['손익비', formatRatio(t.payoffRatio)], ['프로핏 팩터', formatRatio(t.profitFactor)], ['평균 보유일', `${t.avgHoldDays}일`], ['최대 연속 손실', `${t.maxConsecutiveLosses}회`],
          ].map(([k, v]) => <Col key={k} xs={12} md={8} xl={4}><Kpi title={k}>{v}</Kpi></Col>)}
          <Col xs={12} md={8} xl={4}><Kpi title="평균 수익(%)"><Tx t="up">{formatChangeRate(t.avgWin)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="평균 손실(%)"><Tx t="down">{formatChangeRate(t.avgLoss)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="최대 수익(%)"><Tx t="up">{formatChangeRate(t.maxWin)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="최대 손실(%)"><Tx t="down">{formatChangeRate(t.maxLoss)}</Tx></Kpi></Col>
        </Row>
        <div className="mt-3"><Typography.Text type="secondary">승/패 분포</Typography.Text>
          <Progress percent={t.winRate} strokeColor={color.up} railColor={color.down} format={() => `승 ${formatPercent(t.winRate, 1)} / 패 ${formatPercent(100 - t.winRate, 1)}`} /></div>
      </Region>
      <Region title="위험 지표">
        <Table size="small" rowKey="k" pagination={false} dataSource={riskRows} columns={[
          { title: '항목', dataIndex: 'n' }, { title: '값', dataIndex: 'v', align: 'right' }, { title: '설명', dataIndex: 'k', render: (k: string) => <Typography.Text type="secondary">{RISK_DESC[k]}</Typography.Text> },
        ]} />
      </Region>
      <Collapse items={[{ key: 't', label: `개별 거래 ${B.trades.length}건`, children: (
        <Space orientation="vertical" className="w-full">
          <Segmented size="small" value={tradeFilter} onChange={(v) => setTradeFilter(v as typeof tradeFilter)} options={[{ value: 'ALL', label: '전체' }, { value: 'WIN', label: '승' }, { value: 'LOSS', label: '패' }]} />
          <Table size="small" rowKey="id" columns={tradeCols} dataSource={tradeRows} pagination={{ pageSize: 10, showSizeChanger: false, showTotal: (n) => `총 ${n}건` }} />
        </Space>) }]} />
    </div>
  )
  const factor = (
    <div className="flex flex-col gap-3">
      <Region title="팩터 노출"><Table size="small" rowKey="factor" pagination={false} columns={factorCols} dataSource={B.factors} /></Region>
      <Region title="파라미터"><Table size="small" rowKey="name" pagination={false} columns={paramCols} dataSource={B.params} /></Region>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      {demo === 'error' && <Alert type="info" showIcon title="각 영역 상단에 오류 줄이 표시됩니다. «다시 시도»를 누르면 정상으로 돌아갑니다." />}
      <Tabs defaultActiveKey="perf" items={[{ key: 'perf', label: '성과', children: perf }, { key: 'risk', label: '위험·통계', children: risk }, { key: 'factor', label: '팩터·설정', children: factor }]} />
    </div>
  )
}
