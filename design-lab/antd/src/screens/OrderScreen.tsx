import { useMemo, useState } from 'react'
import {
  Alert, App as AntApp, Badge, Button, Card, Col, Descriptions, Form, Input, InputNumber, Modal, Popconfirm, Popover, Progress, Radio, Row, Segmented, Select, Space, Table, Tag, Typography,
} from 'antd'
import type { TableColumnsType } from 'antd'
import { MinusOutlined, PlusOutlined } from '@ant-design/icons'
import {
  ACCOUNTS, ORDERS, POSITIONS, STOCKS, estimateOrder, getOrderBook, getRecentTicks, getStock, tickSizeOf,
  type Order, type OrderCondition, type OrderType, type Side, type Tick,
} from '../shared/data'
import { formatChangeRate, formatDateTime, formatInt, formatKRW, formatQty, formatSignedInt, formatVolume } from '../shared/format'
import { RangeBar, Region, SideTag, SourceTag, StatusTag, Tx } from '../ui/common'
import { useApp, useTones } from '../ui/ctx'

const AutoRefresh = () => <Badge status="processing" text={<Typography.Text type="secondary" className="text-xs">5초 자동 갱신</Typography.Text>} />

function ModifyPopover({ order, onApply }: { order: Order; onApply: (price: number, qty: number) => void }) {
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState<number | null>(order.limitPrice)
  const [qty, setQty] = useState<number | null>(order.qty)
  const ok = !!price && !!qty && qty >= order.filledQty && qty >= 1 && price % tickSizeOf(price) === 0
  return (
    <Popover open={open} onOpenChange={setOpen} trigger="click" title="주문 정정" content={(
      <Space orientation="vertical" size={8}>
        <Space><span className="inline-block w-10">가격</span><InputNumber value={price} onChange={setPrice} step={tickSizeOf(price ?? 1)} min={1} /></Space>
        <Space><span className="inline-block w-10">수량</span><InputNumber value={qty} onChange={setQty} min={Math.max(1, order.filledQty)} /></Space>
        {!ok && <Typography.Text type="danger" className="text-xs">호가단위·수량을 확인하세요</Typography.Text>}
        <Button type="primary" size="small" disabled={!ok} onClick={() => { onApply(price!, qty!); setOpen(false) }}>정정 확인</Button>
      </Space>
    )}>
      <Button size="small" type="link">정정</Button>
    </Popover>
  )
}

export default function OrderScreen({ initialCode }: { initialCode?: string }) {
  const { accountId, demo, strategies } = useApp()
  const { message } = AntApp.useApp()
  const { color } = useTones()
  const [code, setCode] = useState(initialCode ?? '005930')
  const [side, setSide] = useState<Side>('BUY')
  const [type, setType] = useState<OrderType>('LIMIT')
  const [cond, setCond] = useState<OrderCondition>('DAY')
  const stock = getStock(code)
  const [price, setPrice] = useState<number | null>(stock.price)
  const [qty, setQty] = useState<number | null>(null)
  const [errors, setErrors] = useState<{ qty?: string; price?: string }>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const account = ACCOUNTS.find((a) => a.id === accountId)!
  const book = useMemo(() => getOrderBook(code), [code])
  const ticks = useMemo(() => getRecentTicks(code, 30), [code])
  const held = POSITIONS.find((p) => p.accountId === accountId && p.code === code)?.qty ?? 0
  const est = estimateOrder({ accountId, code, side, type, price: type === 'LIMIT' ? price : null, qty: qty ?? 0 })
  const maxQty = side === 'BUY' ? est.maxBuyQty : held
  const tick = tickSizeOf(price ?? stock.price)
  const maxBook = Math.max(...book.asks.map((l) => l.qty), ...book.bids.map((l) => l.qty), 1)
  const bidPct = Math.round((book.totalBidQty / (book.totalBidQty + book.totalAskQty)) * 100)

  const [orders, setOrders] = useState<Order[]>(() => ORDERS.filter((o) => o.status === 'PENDING' || o.status === 'PARTIAL'))
  const [cancelling, setCancelling] = useState<string[]>([])
  const [srcFilter, setSrcFilter] = useState<'ALL' | 'MANUAL' | 'STRATEGY'>('ALL')
  const myOrders = orders.filter((o) => o.accountId === accountId && (srcFilter === 'ALL' || (o.source ?? 'MANUAL') === srcFilter))
  const operating = strategies.filter((x) => x.approval === 'OPERATING' && x.universe.includes(code))

  const changeCode = (c: string) => { setCode(c); setPrice(getStock(c).price); setQty(null); setErrors({}); setServerError(null) }
  const reset = () => { setSide('BUY'); setType('LIMIT'); setCond('DAY'); setPrice(stock.price); setQty(null); setErrors({}); setServerError(null) }
  const validate = () => {
    const e: { qty?: string; price?: string } = {}
    if (!qty || qty < 1) e.qty = '수량은 1 이상이어야 합니다'
    if (type === 'LIMIT') {
      if (!price || price <= 0) e.price = '가격은 0보다 커야 합니다'
      else if (price % tickSizeOf(price) !== 0) e.price = `호가 단위(${formatInt(tickSizeOf(price))}원)에 맞지 않습니다`
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }
  const submit = () => {
    setServerError(null)
    if (validate()) setConfirmOpen(true)
  }
  const doSubmit = () => {
    setSubmitting(true)
    setTimeout(() => {
      setSubmitting(false); setConfirmOpen(false)
      if (demo === 'error') setServerError('서버 오류: 주문을 접수하지 못했습니다 (503 Service Unavailable)')
      else { message.success(`${stock.name} ${side === 'BUY' ? '매수' : '매도'} 주문이 접수되었습니다`); setQty(null) }
    }, 1200)
  }
  const cancel = (id: string) => {
    setCancelling((c) => [...c, id])
    setTimeout(() => { setOrders((o) => o.filter((x) => x.id !== id)); setCancelling((c) => c.filter((x) => x !== id)); message.success('주문이 취소되었습니다') }, 900)
  }

  const orderCols: TableColumnsType<Order> = [
    { title: '주문번호', dataIndex: 'id', fixed: 'left', width: 120 },
    { title: '종목', dataIndex: 'name', width: 130, sorter: (a, b) => a.name.localeCompare(b.name) },
    { title: '구분', dataIndex: 'side', align: 'center', width: 70, render: (v: Side) => <SideTag side={v} /> },
    { title: '출처', key: 'src', align: 'center', width: 90, render: (_, o) => <SourceTag source={o.source} /> },
    { title: '전략명', dataIndex: 'strategyName', width: 200, render: (v: string | undefined, o) => (o.source === 'STRATEGY' && v ? v : '-') },
    { title: '유형/조건', key: 'tc', align: 'center', width: 110, render: (_, o) => `${o.type === 'LIMIT' ? '지정가' : '시장가'}/${o.condition}` },
    { title: '수량', dataIndex: 'qty', align: 'right', width: 80, render: (v: number) => formatInt(v) },
    { title: '체결수량', dataIndex: 'filledQty', align: 'right', width: 90, render: (v: number) => formatInt(v) },
    { title: '지정가', dataIndex: 'limitPrice', align: 'right', width: 120, render: (v: number | null) => (v === null ? '-' : formatKRW(v)) },
    { title: '상태', dataIndex: 'status', align: 'center', width: 90, sorter: (a, b) => a.status.localeCompare(b.status), render: (_, o) => <StatusTag status={o.status} /> },
    { title: '주문시각', dataIndex: 'createdAt', width: 140, defaultSortOrder: 'descend', sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), render: (v: string) => formatDateTime(v) },
    { title: '작업', key: 'act', align: 'center', fixed: 'right', width: 110, render: (_, o) => (
      <Space size={0}>
        <ModifyPopover order={o} onApply={(p, q) => { setTimeout(() => { setOrders((os) => os.map((x) => (x.id === o.id ? { ...x, limitPrice: p, qty: q } : x))); message.success('주문이 정정되었습니다') }, 400) }} />
        <Popconfirm title={o.source === 'STRATEGY' ? <div>이 주문을 취소할까요?<br /><Typography.Text type="warning">전략이 같은 signal로 다시 주문할 수 있습니다</Typography.Text></div> : '이 주문을 취소할까요?'} okText="취소 확인" cancelText="닫기" onConfirm={() => cancel(o.id)}><Button size="small" type="link" danger disabled={cancelling.includes(o.id)}>취소</Button></Popconfirm>
      </Space>) },
  ]
  const tickCols: TableColumnsType<Tick> = [
    { title: '시각', dataIndex: 'time', width: 80 },
    { title: '체결가', dataIndex: 'price', align: 'right', width: 90, render: (v: number, t) => <Tx t={t.side === 'BUY' ? 'up' : 'down'}>{formatInt(v)}</Tx> },
    { title: '수량', dataIndex: 'qty', align: 'right', width: 70, render: (v: number) => formatInt(v) },
    { title: '구분', dataIndex: 'side', align: 'center', width: 60, render: (v: Side) => <SideTag side={v} /> },
  ]
  const bookCols = (kind: 'ask' | 'bid'): TableColumnsType<{ price: number; qty: number }> => [
    { title: '구분', key: 'k', width: 44, render: () => <Typography.Text type="secondary" className="text-xs">{kind === 'ask' ? '매도' : '매수'}</Typography.Text> },
    { title: '호가', dataIndex: 'price', align: 'right', width: 90, render: (v: number) => <Tx t={kind === 'ask' ? 'down' : 'up'}>{formatInt(v)}</Tx> },
    { title: '잔량', dataIndex: 'qty', align: 'right', width: 72, render: (v: number) => formatInt(v) },
    { title: '잔량 막대', key: 'bar', render: (_, l) => <Progress percent={Math.round((l.qty / maxBook) * 100)} showInfo={false} size={['100%', 8]} strokeColor={color[kind === 'ask' ? 'down' : 'up']} /> },
  ]
  const asksTop = [...book.asks].reverse()
  const onBookRow = (l: { price: number }) => ({ onClick: () => { setType('LIMIT'); setPrice(l.price) }, style: { cursor: 'pointer' } })
  const dir = color[side === 'BUY' ? 'up' : 'down']

  return (
    <div className="flex flex-col gap-3">
      <Region title="종목" rows={2}>
        <div className="flex flex-wrap items-start gap-6">
          <Select showSearch value={code} onChange={changeCode} style={{ width: 260 }} optionFilterProp="label" options={STOCKS.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))} />
          <div>
            <Space><Typography.Text strong>{stock.name}</Typography.Text><Typography.Text type="secondary">{stock.code}</Typography.Text><Tag style={{ marginInlineEnd: 0 }}>{stock.market}</Tag><Tag color="blue" style={{ marginInlineEnd: 0 }}>{stock.sector}</Tag></Space>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold"><Tx v={stock.change}>{formatInt(stock.price)}</Tx></span>
              <Tx v={stock.change}>{formatSignedInt(stock.change)}원 ({formatChangeRate(stock.changeRate)})</Tx>
            </div>
          </div>
          <div className="min-w-60 flex-1"><Typography.Text type="secondary">52주 고저 내 위치</Typography.Text><RangeBar price={stock.price} low={stock.low52} high={stock.high52} /></div>
        </div>
        {operating.length > 0 && <Alert className="mt-3" type="info" showIcon title={<span>이 종목을 운영 중인 전략: {operating.map((x) => x.name).join(', ')} (전략 자동 주문 발생 가능)</span>} />}
        <Descriptions className="mt-3" size="small" column={{ xs: 2, md: 4, xl: 8 }} layout="vertical" items={[
          { key: 'o', label: '시가', children: formatInt(stock.open) }, { key: 'h', label: '고가', children: <Tx t="up">{formatInt(stock.dayHigh)}</Tx> },
          { key: 'l', label: '저가', children: <Tx t="down">{formatInt(stock.dayLow)}</Tx> }, { key: 'v', label: '거래량', children: formatVolume(stock.volume) },
          { key: 'a', label: '거래대금', children: formatKRW(stock.tradeAmount) }, { key: 'h5', label: '52주 최고', children: formatInt(stock.high52) },
          { key: 'l5', label: '52주 최저', children: formatInt(stock.low52) }, { key: 'b', label: '베타', children: stock.beta.toFixed(2) },
        ]} />
      </Region>
      <Row gutter={12}>
        <Col xs={24} xl={7}>
          <Region title="호가 (10단계)" extra={<AutoRefresh />} empty={book.asks.length === 0} emptyText="호가 정보 없음" rows={8}>
            <Table size="small" rowKey="price" pagination={false} showHeader columns={bookCols('ask')} dataSource={asksTop} onRow={onBookRow} />
            <div className="flex items-center justify-between px-2 py-1" style={{ background: 'var(--ant-color-fill-quaternary)' }}>
              <Typography.Text strong>현재가 <Tx v={stock.change}>{formatInt(stock.price)}</Tx></Typography.Text>
              <Typography.Text type="secondary">스프레드 {formatInt(book.spread)}원</Typography.Text>
            </div>
            <Table size="small" rowKey="price" pagination={false} showHeader={false} columns={bookCols('bid')} dataSource={book.bids} onRow={onBookRow} />
            <div className="mt-2 text-xs">
              <div className="flex justify-between"><span><Tx t="down">총 매도잔량 {formatInt(book.totalAskQty)}</Tx></span><span><Tx t="up">총 매수잔량 {formatInt(book.totalBidQty)}</Tx></span></div>
              <Progress percent={bidPct} showInfo={false} strokeColor={color.up} railColor={color.down} size={['100%', 8]} />
              <div className="flex justify-between"><Typography.Text type="secondary">매도 {100 - bidPct}%</Typography.Text><Typography.Text type="secondary">매수 {bidPct}%</Typography.Text></div>
            </div>
          </Region>
        </Col>
        <Col xs={24} xl={10}>
          <Card size="small" title={<span style={{ color: dir }}>{side === 'BUY' ? '매수' : '매도'} 주문</span>} style={{ borderTop: `3px solid ${dir}` }} extra={<Typography.Text type="secondary">{account.name}</Typography.Text>}>
            <Space orientation="vertical" className="w-full" size={10}>
              <div className="flex items-center gap-2"><Tag color="default" style={{ marginInlineEnd: 0 }}>주문 출처: 수동</Tag><Typography.Text type="secondary" className="text-xs">전략 자동 주문은 이 폼에서 만들 수 없고, 미체결 표와 거래 내역에서만 보입니다.</Typography.Text></div>
              {serverError && <Alert type="error" showIcon title={serverError} closable onClose={() => setServerError(null)} />}
              <Segmented block value={side} onChange={(v) => { setSide(v as Side); setErrors({}) }} options={[{ value: 'BUY', label: '매수' }, { value: 'SELL', label: '매도' }]} />
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                <Radio.Group optionType="button" value={type} onChange={(e) => { setType(e.target.value); setErrors({}) }} options={[{ value: 'MARKET', label: '시장가' }, { value: 'LIMIT', label: '지정가' }]} />
                <Radio.Group optionType="button" value={cond} onChange={(e) => setCond(e.target.value)} options={['DAY', 'GTC', 'IOC', 'FOK']} />
              </div>
              <Form layout="vertical" size="small" requiredMark={false}>
                <Form.Item label="가격" validateStatus={errors.price ? 'error' : undefined} help={errors.price} className="!mb-2">
                  {type === 'MARKET' ? <Input disabled value="시장가" /> : (
                    <Space.Compact className="w-full">
                      <Button icon={<MinusOutlined />} onClick={() => setPrice(Math.max(tick, (price ?? stock.price) - tick))} aria-label="1틱 내리기" />
                      <InputNumber className="w-full" controls={false} min={0}  value={price} onChange={setPrice} style={{ textAlign: 'right' }} />
                      <Space.Addon>원</Space.Addon>
                      <Button icon={<PlusOutlined />} onClick={() => setPrice((price ?? stock.price) + tick)} aria-label="1틱 올리기" />
                    </Space.Compact>
                  )}
                </Form.Item>
                <Form.Item label="수량" validateStatus={errors.qty ? 'error' : undefined} help={errors.qty} className="!mb-2">
                  <Space.Compact className="w-full">
                    <InputNumber className="w-full" min={0} value={qty} onChange={setQty} />
                    <Space.Addon>주</Space.Addon>
                  </Space.Compact>
                  <Space className="mt-1" size={4}>{[10, 25, 50, 100].map((r) => <Button key={r} size="small" onClick={() => setQty(Math.floor((maxQty * r) / 100))}>{r}%</Button>)}</Space>
                </Form.Item>
              </Form>
              <Descriptions size="small" column={1} bordered items={[
                { key: 'mq', label: side === 'BUY' ? '주문가능수량' : '보유수량', children: formatQty(maxQty) },
                { key: 'av', label: '가용 예수금', children: formatKRW(account.available) },
                { key: 'am', label: '예상 주문금액', children: formatKRW(est.amount) },
                { key: 'fe', label: '수수료', children: formatKRW(est.fee) },
                ...(side === 'SELL' ? [{ key: 'tx', label: '거래세', children: formatKRW(est.tax) }] : []),
                { key: 'to', label: side === 'BUY' ? '총액 (금액+수수료)' : '총액 (금액-수수료-세금)', children: <strong>{formatKRW(est.total)}</strong> },
              ]} />
              <div className="flex items-center gap-2">
                <Button type="primary" danger={side === 'BUY'} size="large" className="flex-1" loading={submitting} onClick={submit}>{side === 'BUY' ? '매수 주문' : '매도 주문'}</Button>
                <Button size="large" onClick={reset}>초기화</Button>
                {est.warnings.length > 0 && <Badge count={est.warnings.length} color="orange" title="경고" />}
              </div>
              <div>
                <Typography.Text type="secondary" className="text-xs">리스크 검사</Typography.Text>
                {est.warnings.length === 0 ? <Alert type="success" showIcon title="검사 통과" /> : (
                  <Space orientation="vertical" className="w-full" size={4}>{est.warnings.map((w) => <Alert key={w} type="warning" showIcon title={w} />)}</Space>
                )}
              </div>
            </Space>
          </Card>
        </Col>
        <Col xs={24} xl={7}>
          <Region title="최근 체결 틱" extra={<AutoRefresh />} empty={ticks.length === 0} emptyText="체결 틱 없음" rows={8}>
            <Table<Tick> size="small" rowKey={(t) => `${t.time}-${t.price}-${t.qty}-${t.side}`} pagination={false} virtual scroll={{ y: 520, x: 300 }} columns={tickCols} dataSource={ticks} />
          </Region>
        </Col>
      </Row>
      <Region title={<Space>미체결 주문<Tag color="processing" style={{ marginInlineEnd: 0 }}>미체결 {myOrders.length}건</Tag></Space>} extra={<Space><Segmented size="small" value={srcFilter} onChange={(v) => setSrcFilter(v as typeof srcFilter)} options={[{ value: 'ALL', label: '전체' }, { value: 'MANUAL', label: '수동' }, { value: 'STRATEGY', label: '전략 자동' }]} /><AutoRefresh /></Space>}
        empty={myOrders.length === 0} emptyText="미체결 주문이 없습니다">
        <Table<Order> size="small" rowKey="id" pagination={false} columns={orderCols} dataSource={myOrders} scroll={{ x: 1450 }} sticky
          rowClassName={(o) => (cancelling.includes(o.id) ? 'opacity-40 pointer-events-none' : '')} />
      </Region>
      <Modal title="주문 확인" open={confirmOpen} onOk={doSubmit} onCancel={() => !submitting && setConfirmOpen(false)} okText={submitting ? '제출 중…' : '확인'} cancelText="취소" confirmLoading={submitting} okButtonProps={{ danger: side === 'BUY' }}>
        <Descriptions size="small" column={1} bordered items={[
          { key: '1', label: '종목', children: `${stock.name} (${stock.code})` },
          { key: '2', label: '방향', children: <SideTag side={side} /> },
          { key: '3', label: '유형/조건', children: `${type === 'LIMIT' ? '지정가' : '시장가'} / ${cond}` },
          { key: '4', label: '수량', children: formatQty(qty ?? 0) },
          { key: '5', label: '가격', children: type === 'LIMIT' ? formatKRW(price ?? 0) : '시장가' },
          { key: '6', label: '총액', children: <strong>{formatKRW(est.total)}</strong> },
        ]} />
        {est.warnings.length > 0 && <Alert className="mt-3" type="warning" showIcon title={`경고 ${est.warnings.length}건: ${est.warnings.join(' / ')}`} />}
      </Modal>
    </div>
  )
}
