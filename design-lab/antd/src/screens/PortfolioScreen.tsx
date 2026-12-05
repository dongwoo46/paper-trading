import { useMemo, useState } from 'react'
import { Alert, Button, Card, Col, Progress, Row, Segmented, Table, Tag, Tooltip } from 'antd'
import type { TableColumnsType } from 'antd'
import { InfoCircleOutlined } from '@ant-design/icons'
import { POSITIONS, getEquitySeries, getPortfolioAnalysis, getStock, type Contribution, type PeriodReturn, type SectorWeight } from '../shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatRatio, formatSignedKRW, tone } from '../shared/format'
import { Kpi, Region, Tx } from '../ui/common'
import { MultiLine, type SeriesDef } from '../ui/charts'
import { useSeriesColors } from '../ui/chartkit'
import { useApp, useTones } from '../ui/ctx'

const PERIODS = { '1개월': 22, '3개월': 90 } as const

export default function PortfolioScreen() {
  const { accountId, nav, demo } = useApp()
  const c = useSeriesColors()
  const { color } = useTones()
  const pa = useMemo(() => getPortfolioAnalysis(accountId), [accountId])
  const [period, setPeriod] = useState<keyof typeof PERIODS>('3개월')
  const [sector, setSector] = useState<string | null>(null)
  const posCount = POSITIONS.filter((p) => p.accountId === accountId).length
  const eq = useMemo(() => getEquitySeries(accountId).slice(-PERIODS[period]), [accountId, period])
  const degraded = demo === 'error'
  const series = useMemo<SeriesDef[]>(() => {
    const s: SeriesDef[] = [{ name: '포트폴리오 누적수익률', color: c.primary, data: eq.map((e) => ({ time: e.date, value: e.cumReturn })), fmt: (v) => formatChangeRate(v) }]
    if (!degraded) s.push({ name: 'KOSPI 누적수익률', color: c.warn, data: eq.map((e) => ({ time: e.date, value: e.kospiCumReturn })), fmt: (v) => formatChangeRate(v) })
    return s
  }, [eq, c, degraded])

  const maxAbs = Math.max(1, ...pa.contributions.map((x) => Math.abs(x.pnl)))
  const contribRows = useMemo(() => pa.contributions.filter((x) => sector === null || getStock(x.code).sector === sector), [pa, sector])

  const retCols: TableColumnsType<PeriodReturn> = [
    { title: '기간', dataIndex: 'label' },
    { title: '포트폴리오(%)', dataIndex: 'portfolio', align: 'right', render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
    { title: 'KOSPI(%)', dataIndex: 'kospi', align: 'right', render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
    { title: '초과수익(%p)', key: 'ex', align: 'right', render: (_, r) => { const e = Math.round((r.portfolio - r.kospi) * 100) / 100; return <Tx v={e}>{`${e > 0 ? '+' : ''}${e.toFixed(2)}%p`}</Tx> } },
  ]
  const secCols: TableColumnsType<SectorWeight> = [
    { title: '섹터', dataIndex: 'sector', render: (v: string) => (v === sector ? <strong>{v}</strong> : v) },
    { title: '평가금액', dataIndex: 'value', align: 'right', render: (v: number) => formatKRW(v) },
    { title: '비중(%)', dataIndex: 'weight', align: 'right', width: 190, render: (v: number) => <div className="flex items-center justify-end gap-2"><Progress percent={v} showInfo={false} size="small" style={{ width: 90, margin: 0 }} /><span>{formatPercent(v)}</span></div> },
  ]
  const conCols: TableColumnsType<Contribution> = [
    { title: '종목', dataIndex: 'name' },
    { title: '손익(원)', dataIndex: 'pnl', align: 'right', defaultSortOrder: 'descend', sorter: (a, b) => a.pnl - b.pnl, render: (v: number, r) => (
      <div className="flex items-center justify-end gap-2">
        <div style={{ width: 70, height: 6, background: 'transparent' }}><div style={{ width: `${(Math.abs(r.pnl) / maxAbs) * 100}%`, height: 6, background: color[tone(v)], marginLeft: 'auto' }} /></div>
        <Tx v={v}>{formatSignedKRW(v)}</Tx>
      </div>) },
    { title: '수익률(%)', dataIndex: 'pnlRate', align: 'right', sorter: (a, b) => a.pnlRate - b.pnlRate, render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
    { title: '기여 비중(%)', dataIndex: 'share', align: 'right', sorter: (a, b) => a.share - b.share, render: (v: number) => formatPercent(v) },
  ]
  const risks = [
    { t: '포트폴리오 베타', v: formatRatio(pa.risk.beta), d: '시장(KOSPI) 대비 민감도. 1보다 작으면 시장보다 덜 움직입니다.' },
    { t: '1일 VaR 95%', v: formatKRW(pa.risk.var95OneDay), sub: `총자산 대비 ${formatPercent(pa.risk.var95Rate)}`, d: '95% 신뢰수준에서 하루 동안 예상되는 최대 손실입니다.' },
    { t: '상위 1종목 집중도', v: formatPercent(pa.risk.top1Weight), d: '가장 큰 종목이 총자산에서 차지하는 비중입니다.' },
    { t: '상위 3종목 집중도', v: formatPercent(pa.risk.top3Weight), d: '상위 3개 종목의 비중 합입니다.' },
    { t: '연환산 변동성', v: formatPercent(pa.risk.volatilityAnnual), d: '일간 수익률 표준편차를 연으로 환산한 값입니다.' },
    { t: '최대낙폭 MDD', v: formatPercent(pa.risk.maxDrawdown), d: '고점 대비 최대 하락폭입니다.' },
  ]
  return (
    <div className="flex flex-col gap-3">
      <Region title="요약" rows={2}>
        <Row gutter={[16, 8]}>
          <Col xs={12} md={8} xl={5}><Kpi title="총자산">{formatKRW(pa.totalEquity)}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="투자금액">{formatKRW(pa.investedValue)}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="현금">{formatKRW(pa.cash)}</Kpi></Col>
          <Col xs={12} md={8} xl={5}><Kpi title="총 손익" sub={<Tx v={pa.totalPnlRate}>{formatChangeRate(pa.totalPnlRate)}</Tx>}><Tx v={pa.totalPnl}>{formatSignedKRW(pa.totalPnl)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="포지션 수">{posCount}개</Kpi></Col>
        </Row>
      </Region>
      <Row gutter={12}>
        <Col xs={24} xl={15}>
          <Region title="자산 추이" errorText="벤치마크 데이터 없음" errorType="warning" retry extra={<Segmented size="small" value={period} onChange={(v) => setPeriod(v as keyof typeof PERIODS)} options={Object.keys(PERIODS)} />}>
            <MultiLine series={series} height={240} />
          </Region>
        </Col>
        <Col xs={24} xl={9}>
          <Region title="기간 수익률">
            <Table size="small" rowKey="label" pagination={false} columns={retCols} dataSource={pa.periodReturns} />
          </Region>
        </Col>
      </Row>
      <Row gutter={12}>
        <Col xs={24} xl={10}>
          <Region title="섹터 비중" extra={sector && <Tag closable onClose={() => setSector(null)}>{sector} 필터</Tag>}>
            <Table size="small" rowKey="sector" pagination={false} columns={secCols} dataSource={[...pa.sectors].sort((a, b) => b.weight - a.weight)}
              onRow={(r) => ({ onClick: () => setSector(sector === r.sector ? null : r.sector), style: { cursor: 'pointer' } })}
              rowClassName={(r) => (r.sector === sector ? 'ant-table-row-selected' : '')} />
          </Region>
        </Col>
        <Col xs={24} xl={14}>
          <Region title="종목 기여도" empty={contribRows.length === 0} emptyText="조건에 맞는 종목이 없습니다" emptyAction={sector ? <Button onClick={() => setSector(null)}>필터 해제</Button> : undefined}>
            <Table size="small" rowKey="code" pagination={false} columns={conCols} dataSource={contribRows}
              onRow={(r) => ({ onClick: () => nav('chart', r.code), style: { cursor: 'pointer' } })} />
          </Region>
        </Col>
      </Row>
      {pa.risk.top1Weight >= 25 ? <Alert type="warning" showIcon title={`상위 1종목 비중이 ${formatPercent(pa.risk.top1Weight)}로 집중도 한도(25%)를 넘었습니다`} /> : (
        <Alert type="info" showIcon title="집중도 경고 없음 (상위 1종목 비중 25% 미만)" />
      )}
      <Region title="위험 지표" rows={2}>
        <Row gutter={[12, 12]}>
          {risks.map((r) => (
            <Col key={r.t} xs={12} md={8} xl={4}>
              <Card size="small" variant="outlined">
                <Kpi title={<span>{r.t} <Tooltip title={r.d}><InfoCircleOutlined /></Tooltip></span>} sub={r.sub}>{r.v}</Kpi>
              </Card>
            </Col>
          ))}
        </Row>
      </Region>
    </div>
  )
}
