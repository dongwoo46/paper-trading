import { useMemo, useState } from 'react'
import { Button, Card, Col, DatePicker, Descriptions, Empty, Form, Row, Select, Space, Table, Tabs, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { ACCOUNTS, EXECUTIONS, FIXED_NOW, ORDERS, SIGNAL_LOGS, STOCKS, STRATEGIES, getSymbolPnl, type Execution, type Order, type OrderSource, type OrderStatus, type Side, type SymbolPnl } from '../shared/data'
import { ORDER_STATUS_LABEL, formatChangeRate, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatQty, formatSignedKRW } from '../shared/format'
import { Kpi, Region, SideTag, SourceTag, StatusTag, Tx } from '../ui/common'
import { useApp } from '../ui/ctx'

const NOW = dayjs(FIXED_NOW.slice(0, 10))
const PRESETS = [
  { label: '오늘', value: [NOW, NOW] as [Dayjs, Dayjs] },
  { label: '1주', value: [NOW.subtract(7, 'day'), NOW] as [Dayjs, Dayjs] },
  { label: '1개월', value: [NOW.subtract(1, 'month'), NOW] as [Dayjs, Dayjs] },
  { label: '3개월', value: [NOW.subtract(3, 'month'), NOW] as [Dayjs, Dayjs] },
]
interface Filter { range: [Dayjs, Dayjs] | null; scope: 'ALL' | 'SELECTED'; side: 'ALL' | Side; source: 'ALL' | OrderSource; code: string | undefined; status: 'ALL' | OrderStatus; strategyId: string | undefined }
const DEFAULT: Filter = { range: PRESETS[3].value, scope: 'SELECTED', side: 'ALL', source: 'ALL', code: undefined, status: 'ALL', strategyId: undefined }
const inRange = (iso: string, r: Filter['range']) => !r || (iso.slice(0, 10) >= r[0].format('YYYY-MM-DD') && iso.slice(0, 10) <= r[1].format('YYYY-MM-DD'))
const accName = (id: string) => ACCOUNTS.find((a) => a.id === id)?.name ?? id
const src = (x: { source?: OrderSource }): OrderSource => x.source ?? 'MANUAL'
const strat = (x: { source?: OrderSource; strategyName?: string }) => (src(x) === 'STRATEGY' && x.strategyName ? x.strategyName : '-')
const ordersById = new Map(ORDERS.map((o) => [o.id, o]))

export default function HistoryScreen() {
  const { accountId } = useApp()
  const [draft, setDraft] = useState<Filter>(DEFAULT)
  const [f, setF] = useState<Filter>(DEFAULT)
  const [tab, setTab] = useState('orders')
  const [exporting, setExporting] = useState(false)
  const acc = f.scope === 'ALL' ? undefined : accountId

  const base = <T extends { accountId: string; side: Side; code: string; source?: OrderSource }>(x: T) =>
    (!acc || x.accountId === acc) && (f.side === 'ALL' || x.side === f.side) && (f.source === 'ALL' || src(x) === f.source) && (!f.code || x.code === f.code)
  const orders = useMemo(() => ORDERS.filter((o) => base(o) && inRange(o.createdAt, f.range) && (f.status === 'ALL' || o.status === f.status) && (!f.strategyId || o.strategyId === f.strategyId)), [f, accountId]) // eslint-disable-line react-hooks/exhaustive-deps
  const execs = useMemo(() => EXECUTIONS.filter((e) => base(e) && inRange(e.executedAt, f.range)), [f, accountId]) // eslint-disable-line react-hooks/exhaustive-deps
  const symRows = useMemo(() => getSymbolPnl(acc).filter((r) => !f.code || r.code === f.code), [acc, f.code])
  const sum = (k: 'amount' | 'fee' | 'tax' | 'netAmount') => execs.reduce((a, e) => a + e[k], 0)
  const buy = execs.filter((e) => e.side === 'BUY').reduce((a, e) => a + e.amount, 0)
  const sell = execs.filter((e) => e.side === 'SELL').reduce((a, e) => a + e.amount, 0)
  const auto = execs.filter((e) => src(e) === 'STRATEGY').reduce((a, e) => a + e.amount, 0)
  const autoShare = sum('amount') === 0 ? 0 : (auto / sum('amount')) * 100
  const reset = () => { setDraft(DEFAULT); setF(DEFAULT) }
  const exportCsv = () => { setExporting(true); setTimeout(() => setExporting(false), 1200) }
  const count = tab === 'orders' ? orders.length : tab === 'execs' ? execs.length : symRows.length
  const emptyNode = <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="조건에 맞는 내역이 없습니다"><Button onClick={reset}>필터 초기화</Button></Empty>
  const pager = { pageSize: 20, showTotal: (t: number) => `총 ${t}건`, showSizeChanger: false }

  const orderCols: TableColumnsType<Order> = [
    { title: '주문번호', dataIndex: 'id', fixed: 'left', width: 120 },
    { title: '주문시각', dataIndex: 'createdAt', width: 140, defaultSortOrder: 'descend', sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), render: (v: string) => formatDateTime(v) },
    { title: '종목', dataIndex: 'name', width: 120 },
    { title: '구분', dataIndex: 'side', align: 'center', width: 70, render: (v: Side) => <SideTag side={v} /> },
    { title: '출처', key: 'src', align: 'center', width: 90, render: (_, o) => <SourceTag source={o.source} /> },
    { title: '전략명', key: 'st', width: 190, render: (_, o) => strat(o) },
    { title: '유형', dataIndex: 'type', align: 'center', width: 80, render: (v: string) => (v === 'LIMIT' ? '지정가' : '시장가') },
    { title: '조건', dataIndex: 'condition', align: 'center', width: 70 },
    { title: '주문수량', dataIndex: 'qty', align: 'right', width: 90, sorter: (a, b) => a.qty - b.qty, render: (v: number) => formatInt(v) },
    { title: '체결수량', dataIndex: 'filledQty', align: 'right', width: 90, sorter: (a, b) => a.filledQty - b.filledQty, render: (v: number) => formatInt(v) },
    { title: '지정가', dataIndex: 'limitPrice', align: 'right', width: 110, sorter: (a, b) => (a.limitPrice ?? 0) - (b.limitPrice ?? 0), render: (v: number | null) => (v === null ? '-' : formatKRW(v)) },
    { title: '평균체결가', dataIndex: 'avgFillPrice', align: 'right', width: 110, sorter: (a, b) => (a.avgFillPrice ?? 0) - (b.avgFillPrice ?? 0), render: (v: number | null) => (v === null ? '-' : formatKRW(v)) },
    { title: '수수료', dataIndex: 'fee', align: 'right', width: 90, sorter: (a, b) => a.fee - b.fee, render: (v: number) => formatKRW(v) },
    { title: '상태', dataIndex: 'status', align: 'center', width: 90, render: (_, o) => <StatusTag status={o.status} /> },
    { title: '사유', dataIndex: 'rejectReason', width: 220, render: (v: string | null, o) => (o.status === 'REJECTED' ? (v ?? '-') : '') },
  ]
  const execCols: TableColumnsType<Execution> = [
    { title: '체결번호', dataIndex: 'id', fixed: 'left', width: 120 },
    { title: '체결일시', dataIndex: 'executedAt', width: 140, defaultSortOrder: 'descend', sorter: (a, b) => a.executedAt.localeCompare(b.executedAt), render: (v: string) => formatDateTime(v) },
    { title: '종목', dataIndex: 'name', width: 120, sorter: (a, b) => a.name.localeCompare(b.name) },
    { title: '구분', dataIndex: 'side', align: 'center', width: 70, render: (v: Side) => <SideTag side={v} /> },
    { title: '출처', key: 'src', align: 'center', width: 90, render: (_, e) => <SourceTag source={e.source} /> },
    { title: '전략명', key: 'st', width: 190, render: (_, e) => strat(e) },
    { title: '수량', dataIndex: 'qty', align: 'right', width: 80, sorter: (a, b) => a.qty - b.qty, render: (v: number) => formatInt(v) },
    { title: '체결가', dataIndex: 'price', align: 'right', width: 110, sorter: (a, b) => a.price - b.price, render: (v: number) => formatKRW(v) },
    { title: '체결금액', dataIndex: 'amount', align: 'right', width: 130, sorter: (a, b) => a.amount - b.amount, render: (v: number) => formatKRW(v) },
    { title: '수수료', dataIndex: 'fee', align: 'right', width: 90, sorter: (a, b) => a.fee - b.fee, render: (v: number) => formatKRW(v) },
    { title: '거래세', dataIndex: 'tax', align: 'right', width: 90, sorter: (a, b) => a.tax - b.tax, render: (v: number) => formatKRW(v) },
    { title: '정산금액', dataIndex: 'netAmount', align: 'right', width: 140, sorter: (a, b) => a.netAmount - b.netAmount, render: (v: number) => <Tx v={v}>{formatSignedKRW(v)}</Tx> },
    { title: '주문번호', dataIndex: 'orderId', width: 120, render: (v: string) => <Typography.Link onClick={(e) => e.stopPropagation()}>{v}</Typography.Link> },
    { title: '계좌', dataIndex: 'accountId', width: 150, render: (v: string) => accName(v) },
  ]
  const n = (k: keyof SymbolPnl) => (a: SymbolPnl, b: SymbolPnl) => (a[k] as number) - (b[k] as number)
  const symCols: TableColumnsType<SymbolPnl> = [
    { title: '종목', dataIndex: 'name', fixed: 'left', width: 140, render: (_, r) => <div className="leading-tight"><div>{r.name}</div><Typography.Text type="secondary" className="text-xs">{r.code}</Typography.Text></div> },
    { title: '거래 수', dataIndex: 'tradeCount', align: 'right', sorter: n('tradeCount') },
    { title: '매수수량', dataIndex: 'buyQty', align: 'right', sorter: n('buyQty'), render: (v: number) => formatInt(v) },
    { title: '매도수량', dataIndex: 'sellQty', align: 'right', sorter: n('sellQty'), render: (v: number) => formatInt(v) },
    { title: '매수금액', dataIndex: 'buyAmount', align: 'right', sorter: n('buyAmount'), render: (v: number) => formatKRW(v) },
    { title: '매도금액', dataIndex: 'sellAmount', align: 'right', sorter: n('sellAmount'), render: (v: number) => formatKRW(v) },
    { title: '수수료+거래세', key: 'ft', align: 'right', sorter: (a, b) => a.fees + a.taxes - (b.fees + b.taxes), render: (_, r) => formatKRW(r.fees + r.taxes) },
    { title: '실현 손익', dataIndex: 'realizedPnl', align: 'right', defaultSortOrder: 'descend', sorter: n('realizedPnl'), render: (v: number) => <Tx v={v}>{formatSignedKRW(v)}</Tx> },
    { title: '실현 수익률', dataIndex: 'realizedRate', align: 'right', sorter: n('realizedRate'), render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
    { title: '미실현 손익', dataIndex: 'unrealizedPnl', align: 'right', sorter: n('unrealizedPnl'), render: (v: number) => <Tx v={v}>{formatSignedKRW(v)}</Tx> },
    { title: '전략 자동 비중', dataIndex: 'strategyShare', align: 'right', sorter: n('strategyShare'), render: (v: number) => formatPercent(v) },
  ]

  const execExpand = (e: Execution) => {
    const o = ordersById.get(e.orderId)
    const siblings = EXECUTIONS.filter((x) => x.orderId === e.orderId)
    const sig = SIGNAL_LOGS.find((l) => l.orderId === e.orderId)
    return (
      <Row gutter={16}>
        <Col xs={24} lg={12}>
          {o && <Descriptions size="small" bordered column={2} title="연결 주문" items={[
            { key: 'a', label: '유형', children: o.type === 'LIMIT' ? '지정가' : '시장가' }, { key: 'b', label: '조건', children: o.condition },
            { key: 'c', label: '주문수량', children: formatQty(o.qty) }, { key: 'd', label: '지정가', children: o.limitPrice === null ? '-' : formatKRW(o.limitPrice) },
            { key: 'e', label: '상태', children: <StatusTag status={o.status} /> }, { key: 'f', label: '주문시각', children: formatDateTime(o.createdAt) },
          ]} />}
          {src(e) === 'STRATEGY' && <div className="mt-2"><Typography.Text strong>생성 signal</Typography.Text> <Typography.Text>{sig ? `${sig.rule} · 지연 ${formatMs(sig.latencyMs)}` : '-'}</Typography.Text></div>}
        </Col>
        <Col xs={24} lg={12}>
          <Typography.Text strong>분할체결 ({siblings.length}건)</Typography.Text>
          <Table size="small" rowKey="id" pagination={false} dataSource={siblings} columns={[
            { title: '체결번호', dataIndex: 'id' }, { title: '체결일시', dataIndex: 'executedAt', render: (v: string) => formatDateTime(v) },
            { title: '수량', dataIndex: 'qty', align: 'right', render: (v: number) => formatInt(v) }, { title: '체결가', dataIndex: 'price', align: 'right', render: (v: number) => formatKRW(v) },
          ]} />
        </Col>
      </Row>
    )
  }
  const orderExpand = (o: Order) => {
    const ex = EXECUTIONS.filter((x) => x.orderId === o.id)
    return ex.length === 0 ? <Typography.Text type="secondary">체결 없음</Typography.Text> : (
      <Table size="small" rowKey="id" pagination={false} dataSource={ex} columns={[
        { title: '체결번호', dataIndex: 'id' }, { title: '시각', dataIndex: 'executedAt', render: (v: string) => formatDateTime(v) },
        { title: '수량', dataIndex: 'qty', align: 'right', render: (v: number) => formatInt(v) }, { title: '체결가', dataIndex: 'price', align: 'right', render: (v: number) => formatKRW(v) },
      ]} />
    )
  }
  const S = Table.Summary
  const sumOrders = (k: 'qty' | 'filledQty' | 'fee') => orders.reduce((a, o) => a + o[k], 0)

  return (
    <div className="flex flex-col gap-3">
      <Card size="small" title="조회 조건">
        <Form layout="inline" className="gap-y-2">
          <Form.Item label="기간"><DatePicker.RangePicker value={draft.range} presets={PRESETS} onChange={(v) => setDraft({ ...draft, range: v && v[0] && v[1] ? [v[0], v[1]] : null })} allowClear /></Form.Item>
          <Form.Item label="계좌"><Select style={{ width: 150 }} value={draft.scope} onChange={(v) => setDraft({ ...draft, scope: v })} options={[{ value: 'ALL', label: '전체' }, { value: 'SELECTED', label: '선택 계좌' }]} /></Form.Item>
          <Form.Item label="구분"><Select style={{ width: 90 }} value={draft.side} onChange={(v) => setDraft({ ...draft, side: v })} options={[{ value: 'ALL', label: '전체' }, { value: 'BUY', label: '매수' }, { value: 'SELL', label: '매도' }]} /></Form.Item>
          <Form.Item label="출처"><Select style={{ width: 110 }} value={draft.source} onChange={(v) => setDraft({ ...draft, source: v })} options={[{ value: 'ALL', label: '전체' }, { value: 'MANUAL', label: '수동' }, { value: 'STRATEGY', label: '전략 자동' }]} /></Form.Item>
          <Form.Item label="종목"><Select style={{ width: 190 }} showSearch allowClear placeholder="종목 검색" optionFilterProp="label" value={draft.code} onChange={(v) => setDraft({ ...draft, code: v })} options={STOCKS.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))} /></Form.Item>
          {tab === 'orders' && <Form.Item label="상태"><Select style={{ width: 120 }} value={draft.status} onChange={(v) => setDraft({ ...draft, status: v })} options={[{ value: 'ALL', label: '전체' }, ...(['PENDING', 'PARTIAL', 'FILLED', 'CANCELLED', 'REJECTED'] as const).map((v) => ({ value: v, label: `${v} (${ORDER_STATUS_LABEL[v]})` }))]} /></Form.Item>}
          {tab === 'orders' && draft.source === 'STRATEGY' && <Form.Item label="전략"><Select style={{ width: 220 }} allowClear placeholder="전략명" value={draft.strategyId} onChange={(v) => setDraft({ ...draft, strategyId: v })} options={STRATEGIES.map((s) => ({ value: s.id, label: s.name }))} /></Form.Item>}
          <Form.Item><Space><Button type="primary" onClick={() => setF(draft)}>조회</Button><Button onClick={reset}>초기화</Button></Space></Form.Item>
        </Form>
      </Card>
      <Region title="요약" rows={2}>
        <Row gutter={[16, 8]}>
          <Col xs={12} md={8} xl={4}><Kpi title="체결 건수">{formatInt(execs.length)}건</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="총 매수금액">{formatKRW(buy)}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="총 매도금액">{formatKRW(sell)}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="수수료+거래세">{formatKRW(sum('fee') + sum('tax'))}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="순현금흐름"><Tx v={sum('netAmount')}>{formatSignedKRW(sum('netAmount'))}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="전략 자동 비중">{formatPercent(autoShare)}</Kpi></Col>
        </Row>
      </Region>
      <Region title="거래 내역" empty={count === 0} emptyText={tab === 'symbols' ? '집계할 체결이 없습니다' : '조건에 맞는 내역이 없습니다'} emptyAction={<Button onClick={reset}>필터 초기화</Button>}
        extra={<Space><Typography.Text type="secondary">{count}건 내보내기</Typography.Text><Button size="small" icon={<DownloadOutlined />} loading={exporting} disabled={count === 0} onClick={exportCsv}>CSV 내려받기</Button></Space>}>
        <Tabs activeKey={tab} onChange={setTab} items={[
          { key: 'orders', label: '주문 이력', children: (
            <Table<Order> size="small" rowKey="id" columns={orderCols} dataSource={orders} scroll={{ x: 1900 }} sticky locale={{ emptyText: emptyNode }} pagination={pager}
              expandable={{ expandedRowRender: orderExpand, expandRowByClick: true }}
              summary={() => (
                <S fixed><S.Row>
                  <S.Cell index={0} colSpan={9}><strong>합계 (주문 {formatInt(orders.length)}건)</strong></S.Cell>
                  <S.Cell index={1} align="right"><strong>{formatInt(sumOrders('qty'))}</strong></S.Cell>
                  <S.Cell index={2} align="right"><strong>{formatInt(sumOrders('filledQty'))}</strong></S.Cell>
                  <S.Cell index={3} colSpan={2} />
                  <S.Cell index={4} align="right"><strong>{formatKRW(sumOrders('fee'))}</strong></S.Cell>
                  <S.Cell index={5} colSpan={2} />
                </S.Row></S>
              )} />) },
          { key: 'execs', label: '체결 이력', children: (
            <Table<Execution> size="small" rowKey="id" columns={execCols} dataSource={execs} scroll={{ x: 1650 }} sticky locale={{ emptyText: emptyNode }} pagination={pager}
              expandable={{ expandedRowRender: execExpand, expandRowByClick: true }}
              summary={() => (
                <S fixed><S.Row>
                  <S.Cell index={0} colSpan={8}><strong>합계 ({formatInt(execs.length)}건)</strong></S.Cell>
                  <S.Cell index={1} />
                  <S.Cell index={2} align="right"><strong>{formatKRW(sum('amount'))}</strong></S.Cell>
                  <S.Cell index={3} align="right"><strong>{formatKRW(sum('fee'))}</strong></S.Cell>
                  <S.Cell index={4} align="right"><strong>{formatKRW(sum('tax'))}</strong></S.Cell>
                  <S.Cell index={5} align="right"><Tx v={sum('netAmount')} strong>{formatSignedKRW(sum('netAmount'))}</Tx></S.Cell>
                  <S.Cell index={6} colSpan={2} />
                </S.Row></S>
              )} />) },
          { key: 'symbols', label: '종목별 손익', children: (
            <Table<SymbolPnl> size="small" rowKey="code" columns={symCols} dataSource={symRows} scroll={{ x: 1400 }} pagination={false} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="집계할 체결이 없습니다" /> }}
              summary={() => (
                <S fixed><S.Row>
                  <S.Cell index={0} colSpan={8}><strong>합계 (실현·미실현 손익)</strong></S.Cell>
                  <S.Cell index={1} align="right"><Tx v={symRows.reduce((a, r) => a + r.realizedPnl, 0)} strong>{formatSignedKRW(symRows.reduce((a, r) => a + r.realizedPnl, 0))}</Tx></S.Cell>
                  <S.Cell index={2} />
                  <S.Cell index={3} align="right"><Tx v={symRows.reduce((a, r) => a + r.unrealizedPnl, 0)} strong>{formatSignedKRW(symRows.reduce((a, r) => a + r.unrealizedPnl, 0))}</Tx></S.Cell>
                  <S.Cell index={4} />
                </S.Row></S>
              )} />) },
        ]} />
      </Region>
    </div>
  )
}
