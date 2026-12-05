import { useMemo, useState } from 'react'
import { Alert, Button, Col, Row, Segmented, Space, Table, Tag, Timeline, Typography } from 'antd'
import { ACCOUNTS, INDEX_SCALE, MARKET_INDICES, NOTIFICATIONS, getEquitySeries, getHomeSummary, type EngineState, type Order } from '../shared/data'
import { ENGINE_LABEL, formatChangeRate, formatDateTime, formatKRW, formatMs, formatPercent, formatQty, formatSignedKRW } from '../shared/format'
import { ConnBadge, Kpi, Region, SideTag, SourceTag, StatusTag, Tx } from '../ui/common'
import { MultiLine, type SeriesDef } from '../ui/charts'
import { useSeriesColors } from '../ui/chartkit'
import { useApp } from '../ui/ctx'

const idx = (v: number) => (v / INDEX_SCALE).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const sidx = (v: number) => `${v > 0 ? '+' : ''}${idx(v)}`
const PERIODS = { '1주': 5, '1개월': 22, '3개월': 90 } as const
const LEVEL = { INFO: 'blue', WARN: 'orange', ERROR: 'red' } as const

export default function HomeScreen() {
  const { accountId, nav, openNoti, strategies } = useApp()
  const h = useMemo(() => getHomeSummary(), [])
  const c = useSeriesColors()
  const [period, setPeriod] = useState<keyof typeof PERIODS>('3개월')
  const account = ACCOUNTS.find((a) => a.id === accountId)!
  const eq = useMemo(() => getEquitySeries(accountId).slice(-PERIODS[period]), [accountId, period])
  const series = useMemo<SeriesDef[]>(() => [
    { name: `${account.name} 평가금액`, color: c.primary, data: eq.map((e) => ({ time: e.date, value: e.equity })), fmt: formatKRW },
    { name: 'KOSPI 누적수익률', color: c.warn, scale: 'left', data: eq.map((e) => ({ time: e.date, value: e.kospiCumReturn })), fmt: (v) => formatChangeRate(v) },
  ], [eq, c, account.name])
  const count = (e: EngineState) => strategies.filter((s) => s.engine === e).length
  const pending = strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length
  const validating = strategies.filter((s) => s.approval === 'VALIDATING').length
  const recent = [...NOTIFICATIONS].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4)

  const cols = [
    { title: '시각', dataIndex: 'createdAt', width: 140, render: (v: string) => formatDateTime(v) },
    { title: '전략명', dataIndex: 'strategyName', render: (v: string, o: Order) => <Space size={6}><SourceTag source={o.source} />{v}</Space> },
    { title: '종목', dataIndex: 'name' },
    { title: '구분', dataIndex: 'side', align: 'center' as const, render: (_: unknown, o: Order) => <SideTag side={o.side} /> },
    { title: '수량', dataIndex: 'qty', align: 'right' as const, render: (v: number) => formatQty(v) },
    { title: '상태', dataIndex: 'status', align: 'center' as const, render: (_: unknown, o: Order) => <StatusTag status={o.status} /> },
  ]
  const engineItems: [EngineState, string][] = [['RUNNING', 'success'], ['PAUSED', 'warning'], ['STOPPED', 'default'], ['NOT_DEPLOYED', 'default']]
  return (
    <div className="flex flex-col gap-3">
      <Region title="시장 지수">
        <Row gutter={[16, 8]}>
          {MARKET_INDICES.map((m) => (
            <Col key={m.name} xs={12} md={6}>
              <Typography.Text type="secondary">{m.name}</Typography.Text>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-semibold">{idx(m.value)}</span>
                <Tx v={m.change}>{sidx(m.change)} ({formatChangeRate(m.changeRate)})</Tx>
              </div>
            </Col>
          ))}
        </Row>
      </Region>
      <Region title="핵심 지표" rows={2}>
        <Row gutter={[16, 12]}>
          <Col xs={12} md={8} xl={4}><Kpi title="총자산" onClick={() => nav('portfolio')}>{formatKRW(h.totalEquity)}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="오늘 손익" sub={<Tx v={h.dayPnlRate}>{formatChangeRate(h.dayPnlRate)}</Tx>}><Tx v={h.dayPnl}>{formatSignedKRW(h.dayPnl)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="누적 손익" sub={<Tx v={h.totalPnlRate}>{formatChangeRate(h.totalPnlRate)}</Tx>}><Tx v={h.totalPnl}>{formatSignedKRW(h.totalPnl)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="예수금" sub={`현금 비중 ${formatPercent(h.cashRatio)}`}>{formatKRW(h.cash)}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="미체결 주문" onClick={() => nav('order')}>{h.openOrderCount}건</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="오늘 체결">{h.todayExecutionCount}건</Kpi></Col>
        </Row>
      </Region>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={8}>
          <Region title={`전략 엔진 상태 (전체 ${strategies.length}개)`} rows={2} className="h-full">
            <Row gutter={[8, 8]}>
              {engineItems.map(([e, color]) => (
                <Col span={12} key={e}>
                  <div className="cursor-pointer" onClick={() => nav('strategy', e)}>
                    <Tag color={color} style={{ marginInlineEnd: 0 }}>{ENGINE_LABEL[e]}</Tag>
                    <div className="text-xl font-semibold">{count(e)}개</div>
                  </div>
                </Col>
              ))}
            </Row>
          </Region>
        </Col>
        <Col xs={24} xl={8}>
          <Region title="승인 대기 전략" rows={2} className="h-full">
            <Space size={24}>
              <Kpi title="승인대기"><Tx t="flat">{pending}건</Tx></Kpi>
              <Kpi title="검증중">{validating}건</Kpi>
            </Space>
            <Alert className="mt-2" type="warning" showIcon title="승인 전에는 주문이 생성되지 않습니다" />
            <Button className="mt-2" type="primary" onClick={() => nav('research')}>검토하러 가기</Button>
          </Region>
        </Col>
        <Col xs={24} xl={8}>
          <Region title="시장 데이터 수집 상태" errorText="수집 상태를 불러오지 못했습니다" rows={2} className="h-full">
            <Space orientation="vertical" className="w-full" size={8}>
              {h.collector.map((s) => (
                <div key={s.id} className="flex cursor-pointer items-center justify-between" onClick={() => nav('collector')}>
                  <Space><strong>{s.name}</strong><ConnBadge status={s.status} /></Space>
                  <Typography.Text type="secondary">WebSocket 지연 {formatMs(s.wsLatencyMs)}</Typography.Text>
                </div>
              ))}
            </Space>
          </Region>
        </Col>
      </Row>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={16}>
          <Region title="자산 추이" extra={<Segmented size="small" value={period} onChange={(v) => setPeriod(v as keyof typeof PERIODS)} options={Object.keys(PERIODS)} />}>
            <MultiLine series={series} height={260} />
          </Region>
        </Col>
        <Col xs={24} xl={8}>
          <Region title="알림" extra={<Button type="link" size="small" onClick={openNoti}>전체 보기</Button>} className="h-full">
            <Timeline items={recent.map((n) => ({ color: LEVEL[n.level], content: <div><Tag color={n.level === 'ERROR' ? 'error' : n.level === 'WARN' ? 'warning' : 'processing'} style={{ marginInlineEnd: 4 }}>{n.level}</Tag>{n.title}<div><Typography.Text type="secondary" className="text-xs">{formatDateTime(n.at)}</Typography.Text></div></div> }))} />
          </Region>
        </Col>
      </Row>
      <Region title="최근 자동 주문" empty={h.recentAutoOrders.length === 0} emptyText="전략이 만든 주문이 없습니다">
        <Table size="small" rowKey="id" pagination={false} columns={cols} dataSource={h.recentAutoOrders} />
      </Region>
    </div>
  )
}
