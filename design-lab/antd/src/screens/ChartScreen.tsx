import { useMemo, useState } from 'react'
import { Button, Checkbox, Col, Descriptions, Input, Row, Segmented, Space, Table, Tag, Typography } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { POSITIONS, STOCKS, getCandles, getStock, type MarketType, type Timeframe } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatSignedInt, formatSignedKRW, formatVolume, formatDateTime } from '../shared/format'
import { RangeBar, Region, Tx } from '../ui/common'
import { CandleChart, type CandleHover, type Indicator } from '../ui/charts'
import { bollinger, sma, useSeriesColors } from '../ui/chartkit'
import { useApp } from '../ui/ctx'

const RANGES = { '1개월': 22, '3개월': 65, '전체': 120 } as const
const IND_OPTIONS: { value: Indicator; label: string }[] = [
  { value: 'MA5', label: 'MA5' }, { value: 'MA20', label: 'MA20' }, { value: 'MA60', label: 'MA60' }, { value: 'BB', label: '볼린저(20, 2σ)' },
]

export default function ChartScreen({ initialCode }: { initialCode?: string }) {
  const { accountId, nav, strategies } = useApp()
  const c = useSeriesColors()
  const [code, setCode] = useState(initialCode ?? '005930')
  const [tf, setTf] = useState<Timeframe>('1d')
  const [inds, setInds] = useState<Indicator[]>(['MA20'])
  const [range, setRange] = useState<keyof typeof RANGES>('3개월')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'name' | 'rate' | 'amount'>('name')
  const [mkt, setMkt] = useState<'ALL' | MarketType>('ALL')
  const [hover, setHover] = useState<CandleHover | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const stock = getStock(code)
  const candles = useMemo(() => getCandles(code, tf), [code, tf])
  const last = candles[candles.length - 1]
  const hv = hover ?? (last ? { time: last.time, o: last.open, h: last.high, l: last.low, c: last.close, v: last.volume, ind: {} } : null)
  const opStrategies = strategies.filter((x) => x.approval === 'OPERATING' && x.universe.includes(code))
  const held = POSITIONS.find((p) => p.accountId === accountId && p.code === code)
  const list = useMemo(() => STOCKS.filter((s) => (mkt === 'ALL' || s.market === mkt) && (q === '' || s.name.toLowerCase().includes(q.toLowerCase()) || s.code.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'rate' ? b.changeRate - a.changeRate : b.tradeAmount - a.tradeAmount)), [q, sort, mkt])

  const daily = useMemo(() => getCandles(code, '1d'), [code])
  const closes = daily.map((d) => d.close)
  const ma20 = sma(closes, 20)[closes.length - 1]
  const bb = bollinger(closes)[closes.length - 1]
  const gap = ma20 ? ((closes[closes.length - 1] / ma20 - 1) * 100) : 0
  const pb = bb ? ((closes[closes.length - 1] - bb.lower) / (bb.upper - bb.lower)) * 100 : 0
  const legendColor: Record<string, string> = { MA5: c.warn, MA20: c.purple, MA60: c.success, BB: c.info }
  const refresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 900) }
  const timeLabel = hv ? (hv.time.length > 10 ? formatDateTime(hv.time) : hv.time) : ''

  return (
    <Row gutter={12}>
      <Col xs={24} xl={5}>
        <Region title="종목" empty={list.length === 0} emptyText="검색 결과가 없습니다" bodyStyle={{ padding: 8 }} rows={6}
          extra={<Segmented size="small" value={sort} onChange={(v) => setSort(v as typeof sort)} options={[{ value: 'name', label: '이름' }, { value: 'rate', label: '등락률' }, { value: 'amount', label: '거래대금' }]} />}>
          <Input.Search allowClear size="small" placeholder="종목명·코드 검색" onChange={(e) => setQ(e.target.value)} />
          <div className="my-2 flex flex-wrap gap-1">
            {(['ALL', 'KOSPI', 'KOSDAQ', 'NASDAQ'] as const).map((m) => <Tag.CheckableTag key={m} checked={mkt === m} onChange={() => setMkt(m)}>{m === 'ALL' ? '전체' : m}</Tag.CheckableTag>)}
          </div>
          <Table size="small" rowKey="code" showHeader={false} pagination={false} dataSource={list} scroll={{ y: 520 }}
            onRow={(r) => ({ onClick: () => setCode(r.code), style: { cursor: 'pointer' } })} rowClassName={(r) => (r.code === code ? 'ant-table-row-selected' : '')}
            columns={[
              { dataIndex: 'name', render: (_: unknown, r) => <div className="leading-tight"><div className="font-medium">{r.name}</div><Typography.Text type="secondary" className="text-xs">{r.code}</Typography.Text></div> },
              { dataIndex: 'price', align: 'right', render: (_: unknown, r) => <div className="leading-tight"><div>{formatInt(r.price)}</div><Tx v={r.changeRate}><span className="text-xs">{formatChangeRate(r.changeRate)}</span></Tx></div> },
            ]} />
        </Region>
      </Col>
      <Col xs={24} xl={13}>
        <Region title={`${stock.name} (${stock.code})`} empty={candles.length === 0} emptyText="표시할 봉이 없습니다" rows={8}
          extra={<Space wrap>
            <Segmented size="small" value={tf} onChange={(v) => setTf(v as Timeframe)} options={[{ value: '1m', label: '1분' }, { value: '5m', label: '5분' }, { value: '1d', label: '1일' }]} />
            {tf === '1d' && <Segmented size="small" value={range} onChange={(v) => setRange(v as keyof typeof RANGES)} options={Object.keys(RANGES)} />}
            <Button size="small" icon={<ReloadOutlined spin={refreshing} />} onClick={refresh} aria-label="새로고침" />
          </Space>}>
          <Checkbox.Group value={inds} onChange={(v) => setInds(v as Indicator[])} options={IND_OPTIONS} />
          <div className="my-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ minHeight: 20 }}>
            <Typography.Text type="secondary">{timeLabel}</Typography.Text>
            {hv && <>
              <span>시 {formatInt(hv.o)}</span><span>고 <Tx t="up">{formatInt(hv.h)}</Tx></span><span>저 <Tx t="down">{formatInt(hv.l)}</Tx></span>
              <span>종 <Tx t={hv.c >= hv.o ? 'up' : 'down'} strong>{formatInt(hv.c)}</Tx></span><span>거래량 {formatVolume(hv.v)}</span>
            </>}
            {inds.flatMap((i) => (i === 'BB' ? ['BB상단', 'BB중심', 'BB하단'] : [i])).map((k) => (
              <span key={k} className="inline-flex items-center gap-1"><i style={{ background: legendColor[k.startsWith('BB') ? 'BB' : k], width: 10, height: 3, display: 'inline-block' }} />{k}{hover?.ind[k] !== undefined && ` ${formatInt(hover.ind[k])}`}</span>
            ))}
          </div>
          <CandleChart candles={candles} indicators={inds} onHover={setHover} visible={tf === '1d' ? RANGES[range] : undefined} avgPrice={held?.avgPrice} height={460} />
        </Region>
      </Col>
      <Col xs={24} xl={6}>
        <Region title="종목 요약" rows={6}>
          <Space orientation="vertical" className="w-full" size={10}>
            <div>
              <Space><Tag style={{ marginInlineEnd: 0 }}>{stock.market}</Tag><Tag color="blue" style={{ marginInlineEnd: 0 }}>{stock.sector}</Tag></Space>
              <div className="text-2xl font-semibold"><Tx v={stock.change}>{formatKRW(stock.price)}</Tx></div>
              <Tx v={stock.change}>{formatSignedInt(stock.change)}원 ({formatChangeRate(stock.changeRate)})</Tx>
            </div>
            <Descriptions size="small" column={1} colon={false} items={[
              { key: 'o', label: '시가', children: formatInt(stock.open) }, { key: 'h', label: '고가', children: <Tx t="up">{formatInt(stock.dayHigh)}</Tx> },
              { key: 'l', label: '저가', children: <Tx t="down">{formatInt(stock.dayLow)}</Tx> }, { key: 'v', label: '거래량', children: formatVolume(stock.volume) },
              { key: 'a', label: '거래대금', children: formatKRW(stock.tradeAmount) }, { key: 'b', label: '베타', children: stock.beta.toFixed(2) },
            ]} />
            <div><Typography.Text type="secondary">52주 고저</Typography.Text><RangeBar price={stock.price} low={stock.low52} high={stock.high52} /></div>
            <Descriptions size="small" column={1} colon={false} items={[
              { key: 'g', label: '20일선 이격', children: <Tx v={gap}>{formatChangeRate(gap)}</Tx> },
              { key: 'p', label: '볼린저 %B', children: formatPercent(pb, 1) },
            ]} />
            {opStrategies.length > 0 && <Typography.Text type="secondary" className="text-xs">운영 전략: {opStrategies.map((x) => x.name).join(', ')}</Typography.Text>}
            {held && <Typography.Text type="secondary" className="text-xs">보유: {formatInt(held.qty)}주 · 평균 {formatKRW(held.avgPrice)} · <Tx v={held.pnl}>{formatSignedKRW(held.pnl)}</Tx></Typography.Text>}
            <Button type="primary" block onClick={() => nav('order', code)}>주문하기</Button>
          </Space>
        </Region>
      </Col>
    </Row>
  )
}
