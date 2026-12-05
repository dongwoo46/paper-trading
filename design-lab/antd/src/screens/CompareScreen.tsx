import { useMemo, useState } from 'react'
import { Alert, App as AntApp, Button, Card, Col, Collapse, Row, Segmented, Space, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { BASELINE_PERF, CLONE_ACCOUNTS, STRATEGY_PERFORMANCE, getComparisonRows, type ComparisonRow, type PerfSeries } from '../shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatRatio } from '../shared/format'
import { ApprovalTag, Kpi, ModeTag, NoticeBar, OrderableTag, Region, Tx } from '../ui/common'
import { MultiLine, type SeriesDef } from '../ui/charts'
import { useSeriesColors } from '../ui/chartkit'
import { useApp } from '../ui/ctx'

const KIND_TEXT = { MINE: '내 전략', COPIED: '타인 전략 복제', BASELINE: 'baseline' } as const
const PERIODS = { '1개월': 22, '3개월': 90 } as const
const sgn = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`
type Row = ComparisonRow & { group: keyof typeof KIND_TEXT }
const BEST = <Tag color="gold" style={{ marginInlineStart: 4, marginInlineEnd: 0 }}>★ 최고</Tag>

export default function CompareScreen() {
  const { strategies } = useApp()
  const { message } = AntApp.useApp()
  const c = useSeriesColors()
  const [picked, setPicked] = useState<string[]>(CLONE_ACCOUNTS.map((x) => x.id))
  const [period, setPeriod] = useState<keyof typeof PERIODS>('3개월')
  const [sort, setSort] = useState<{ key: keyof ComparisonRow; order: 'ascend' | 'descend' } | null>(null)

  const all: Row[] = useMemo(() => getComparisonRows().map((r) => ({ ...r, group: r.kind === 'BASELINE' ? 'BASELINE' : (CLONE_ACCOUNTS.find((x) => x.id === r.id)?.sourceType ?? 'COPIED') })), [])
  const chosen = all.filter((r) => r.kind === 'BASELINE' || picked.includes(r.id))
  const base = chosen.find((r) => r.kind === 'BASELINE')!
  const others = chosen.filter((r) => r.kind !== 'BASELINE').sort((a, b) => (sort ? (sort.order === 'ascend' ? 1 : -1) * ((a[sort.key] as number) - (b[sort.key] as number)) : 0))
  const rows = [base, ...others]
  const best = (k: keyof ComparisonRow, withBase: boolean) => Math.max(...chosen.filter((r) => withBase || r.kind !== 'BASELINE').map((r) => r[k] as number))
  const mark = (k: keyof ComparisonRow, withBase: boolean, r: Row, node: React.ReactNode) => <span>{node}{r[k] === best(k, withBase) && (withBase || r.kind !== 'BASELINE') && BEST}</span>
  const sorter = (k: keyof ComparisonRow) => ({ sorter: true as const, sortOrder: sort?.key === k ? sort.order : null })

  const cols: TableColumnsType<Row> = [
    { title: '대상', dataIndex: 'name', width: 260, render: (_, r) => {
      const cl = CLONE_ACCOUNTS.find((x) => x.id === r.id)
      return <Space orientation="vertical" size={0}><strong>{r.name}</strong>{cl ? <Space size={4}><Tag style={{ marginInlineEnd: 0 }}>{cl.id}</Tag><ModeTag mode={cl.mode} /></Space> : <Tag style={{ marginInlineEnd: 0 }}>KOSPI 단순 보유</Tag>}</Space>
    } },
    { title: '구분', dataIndex: 'group', align: 'center', width: 130, render: (v: keyof typeof KIND_TEXT) => <Tag color={v === 'BASELINE' ? 'default' : v === 'MINE' ? 'blue' : 'purple'} style={{ marginInlineEnd: 0 }}>{KIND_TEXT[v]}</Tag> },
    { title: '누적수익률', dataIndex: 'cumReturn', align: 'right', ...sorter('cumReturn'), render: (v: number, r) => mark('cumReturn', true, r, <Tx v={v}>{formatChangeRate(v)}</Tx>) },
    { title: 'baseline 대비 초과수익', dataIndex: 'excess', align: 'right', ...sorter('excess'), render: (v: number, r) => mark('excess', true, r, <Tx v={v}>{sgn(v)}%p</Tx>) },
    { title: 'MDD', dataIndex: 'mdd', align: 'right', ...sorter('mdd'), render: (v: number, r) => mark('mdd', true, r, formatPercent(v)) },
    { title: '샤프', dataIndex: 'sharpe', align: 'right', ...sorter('sharpe'), render: (v: number, r) => mark('sharpe', true, r, formatRatio(v)) },
    { title: '승률', dataIndex: 'winRate', align: 'right', ...sorter('winRate'), render: (v: number, r) => (r.kind === 'BASELINE' ? '-' : mark('winRate', false, r, formatPercent(v))) },
    { title: '손익비', dataIndex: 'payoffRatio', align: 'right', ...sorter('payoffRatio'), render: (v: number, r) => (r.kind === 'BASELINE' ? '-' : mark('payoffRatio', false, r, formatRatio(v))) },
  ]

  const palette = [c.primary, c.success, c.purple, c.up]
  const perfOf = (id: string): PerfSeries => (id === BASELINE_PERF.id ? BASELINE_PERF : CLONE_ACCOUNTS.find((x) => x.id === id)!.perf)
  const chosenKey = chosen.map((r) => r.id).join(',')
  const series = useMemo<SeriesDef[]>(() => chosen.map((r, i) => {
    const p = perfOf(r.id)
    const pts = p.series.slice(-PERIODS[period])
    const start = pts[0].equity
    return { name: r.kind === 'BASELINE' ? 'baseline (KOSPI)' : r.name, color: r.kind === 'BASELINE' ? c.text : palette[(i - 1) % palette.length], dashed: r.kind === 'BASELINE',
      data: pts.map((x) => ({ time: x.date, value: Math.round(((x.equity / start - 1) * 100) * 100) / 100 })), fmt: (v: number) => formatChangeRate(v) }
  }), [chosenKey, period, c]) // eslint-disable-line react-hooks/exhaustive-deps

  const segLabels = BASELINE_PERF.segments.map((s) => s.label)
  const segCols: TableColumnsType<{ label: string; idx: number }> = [
    { title: '구간', dataIndex: 'label' },
    { title: 'baseline', key: 'b', align: 'right', render: (_, r) => <Tx v={BASELINE_PERF.segments[r.idx].baseline}>{formatChangeRate(BASELINE_PERF.segments[r.idx].baseline)}</Tx> },
    ...others.map((o) => ({
      title: o.name, key: o.id, align: 'right' as const,
      render: (_: unknown, r: { idx: number }) => {
        const v = perfOf(o.id).segments[r.idx].strategy
        const b = BASELINE_PERF.segments[r.idx].baseline
        return <Space size={4}><Tx v={v}>{formatChangeRate(v)}</Tx><Tag color={v > b ? 'red' : 'default'} style={{ marginInlineEnd: 0 }}>{v > b ? '▲ 초과' : '▼ 미달'}</Tag></Space>
      },
    })),
  ]

  const perfCols: TableColumnsType<PerfSeries> = [
    { title: '전략명', dataIndex: 'name' },
    { title: '버전', key: 'v', align: 'center', render: (_, p) => `v${strategies.find((s) => s.id === p.id)?.version ?? '-'}` },
    { title: '승인 상태', key: 'a', align: 'center', render: (_, p) => { const s = strategies.find((x) => x.id === p.id); return s ? <ApprovalTag status={s.approval} /> : '-' } },
    { title: '기준', dataIndex: 'basis', align: 'center', render: (v: PerfSeries['basis'], p) => {
      const s = strategies.find((x) => x.id === p.id)
      return <Space size={4}><Tag color={v === 'LIVE_SIM' ? 'green' : 'default'} style={{ marginInlineEnd: 0 }}>{v === 'LIVE_SIM' ? '실시간 모의' : '백테스트'}</Tag>{s && s.approval !== 'OPERATING' && s.approval !== 'INACTIVE' && <OrderableTag approval={s.approval} engine={s.engine} />}</Space>
    } },
    { title: '누적수익률', key: 'r', align: 'right', sorter: (a, b) => a.stats.cumReturn - b.stats.cumReturn, render: (_, p) => <Tx v={p.stats.cumReturn}>{formatChangeRate(p.stats.cumReturn)}</Tx> },
    { title: 'MDD', key: 'm', align: 'right', sorter: (a, b) => a.stats.mdd - b.stats.mdd, render: (_, p) => formatPercent(p.stats.mdd) },
    { title: '샤프', key: 's', align: 'right', sorter: (a, b) => a.stats.sharpe - b.stats.sharpe, render: (_, p) => formatRatio(p.stats.sharpe) },
    { title: '승률', key: 'w', align: 'right', render: (_, p) => formatPercent(p.stats.winRate) },
    { title: '손익비', key: 'p', align: 'right', render: (_, p) => formatRatio(p.stats.payoffRatio) },
  ]

  return (
    <div className="flex flex-col gap-3">
      <NoticeBar text="내 전략과 다른 사람 전략을 복제한 별도 계좌에서 같은 기간·같은 초기자본으로 운영한 결과를 비교합니다." />
      <Card size="small" title="비교 대상">
        <Space wrap>
          <Tag.CheckableTag checked disabled>baseline (KOSPI) · 고정</Tag.CheckableTag>
          {CLONE_ACCOUNTS.map((x) => <Tag.CheckableTag key={x.id} checked={picked.includes(x.id)} onChange={(ck) => setPicked(ck ? [...picked, x.id] : picked.filter((i) => i !== x.id))}>{x.name}</Tag.CheckableTag>)}
        </Space>
      </Card>
      <Region title="비교 표" empty={others.length === 0 && false} bodyStyle={{ paddingTop: 8 }}>
        <Table<Row> size="small" rowKey="id" columns={cols} dataSource={rows} pagination={false} scroll={{ x: 1000 }}
          onChange={(_p, _f, s) => { const x = Array.isArray(s) ? s[0] : s; setSort(x?.order ? { key: x.field as keyof ComparisonRow, order: x.order } : null) }}
          rowClassName={(r) => (r.kind === 'BASELINE' ? 'ant-table-row-selected' : '')} />
        <Collapse className="mt-3" items={[{ key: 'perf', label: '전략 버전별 성과', children: <Table<PerfSeries> size="small" rowKey="id" columns={perfCols} dataSource={STRATEGY_PERFORMANCE} pagination={{ pageSize: 6, showSizeChanger: false }} /> }]} />
      </Region>
      <Region title="누적수익률 곡선" extra={<Segmented size="small" value={period} onChange={(v) => setPeriod(v as keyof typeof PERIODS)} options={Object.keys(PERIODS)} />}>
        {others.length === 0 && <Alert className="mb-2" type="info" showIcon title="비교할 복제 계좌를 선택하면 함께 표시됩니다 (현재 baseline만 표시)" />}
        <MultiLine series={series} height={280} />
      </Region>
      <Region title="구간별 성과">
        <Table size="small" rowKey="label" pagination={false} columns={segCols} dataSource={segLabels.map((label, idx) => ({ label, idx }))} scroll={{ x: 700 }} />
      </Region>
      <Region title="복제 계좌" rows={3}>
        <Row gutter={[12, 12]}>
          {CLONE_ACCOUNTS.map((x) => (
            <Col key={x.id} xs={24} lg={8}>
              <Card size="small" type="inner" title={<Space>{x.name}<ModeTag mode={x.mode} /></Space>}>
                <Space orientation="vertical" size={4} className="w-full">
                  <div className="flex justify-between"><Typography.Text type="secondary">출처</Typography.Text><span>{x.sourceType === 'MINE' ? '내 전략' : x.sourceOwner}</span></div>
                  <div className="flex justify-between"><Typography.Text type="secondary">원본 전략</Typography.Text><span>{x.sourceStrategyName}</span></div>
                  <div className="flex justify-between"><Typography.Text type="secondary">시작일</Typography.Text><span>{x.startedAt}</span></div>
                  <Kpi title="현재 평가금액">{formatKRW(x.currentEquity)}</Kpi>
                  <div>누적수익률 <Tx v={x.perf.stats.cumReturn} strong>{formatChangeRate(x.perf.stats.cumReturn)}</Tx></div>
                  {x.sourceType === 'COPIED' && <Typography.Text type="secondary" className="text-xs">복제본이며 원본과 독립된 별도 계좌에서 운영됩니다</Typography.Text>}
                  <Button size="small" onClick={() => message.info('복제 설정 보기는 비교용 화면에서 미구현입니다')}>복제 설정 보기</Button>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Region>
    </div>
  )
}
