import { useMemo, useState } from 'react'
import { Badge, Button, Card, Col, Descriptions, Input, Row, Select, Space, Table, Tag, Typography, theme } from 'antd'
import type { TableColumnsType } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { ACCOUNTS, POSITIONS, getStock, getAccountPnl, getSymbolPnl, type MarketType, type Position, type PriceSource } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatQty, formatSignedKRW } from '../shared/format'
import { Kpi, ModeTag, RangeBar, Region, Tx } from '../ui/common'
import { useApp } from '../ui/ctx'

const SRC_COLOR: Record<PriceSource, string> = { KIS_WS: 'green', KIS_REST: 'cyan', LOCAL: 'default' }

export default function AccountScreen() {
  const { accountId, setAccountId, nav } = useApp()
  const { token } = theme.useToken()
  const account = ACCOUNTS.find((a) => a.id === accountId)!
  const pa = useMemo(() => getAccountPnl(accountId), [accountId])
  const symPnl = useMemo(() => getSymbolPnl(accountId), [accountId])
  const [q, setQ] = useState('')
  const [market, setMarket] = useState<'ALL' | MarketType>('ALL')
  const [pick, setPick] = useState<{ acc: string; code: string } | null>(null)
  const selected = pick?.acc === accountId ? pick.code : null
  const setSelected = (code: string) => setPick({ acc: accountId, code })
  const [refreshing, setRefreshing] = useState(false)
  const all = useMemo(() => POSITIONS.filter((p) => p.accountId === accountId), [accountId])
  const rows = useMemo(() => all.filter((p) => (market === 'ALL' || p.market === market) && (q === '' || p.name.toLowerCase().includes(q.toLowerCase()) || p.code.toLowerCase().includes(q.toLowerCase()))), [all, q, market])
  const sum = (f: (p: Position) => number) => rows.reduce((a, p) => a + f(p), 0)
  const cost = sum((p) => p.costBasis)
  const sel = all.find((p) => p.code === selected)
  const refresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 900) }

  const cols: TableColumnsType<Position> = [
    { title: '종목', dataIndex: 'name', fixed: 'left', width: 150, sorter: (a, b) => a.name.localeCompare(b.name), render: (_, p) => <div className="leading-tight"><div className="font-medium">{p.name}</div><Typography.Text type="secondary" className="text-xs">{p.code}</Typography.Text></div> },
    { title: '시장', dataIndex: 'market', align: 'center', width: 80, render: (v: string) => <Tag style={{ marginInlineEnd: 0 }}>{v}</Tag> },
    { title: '수량', dataIndex: 'qty', align: 'right', width: 80, sorter: (a, b) => a.qty - b.qty, render: (v: number) => formatQty(v) },
    { title: '평균단가', dataIndex: 'avgPrice', align: 'right', width: 110, sorter: (a, b) => a.avgPrice - b.avgPrice, render: (v: number) => formatKRW(v) },
    { title: '현재가', dataIndex: 'price', align: 'right', width: 110, sorter: (a, b) => a.price - b.price, render: (v: number | null) => (v == null ? '-' : formatKRW(v)) },
    { title: '평가금액', dataIndex: 'marketValue', align: 'right', width: 130, defaultSortOrder: 'descend', sorter: (a, b) => a.marketValue - b.marketValue, render: (v: number) => formatKRW(v) },
    { title: '미실현 손익', dataIndex: 'pnl', align: 'right', width: 130, sorter: (a, b) => a.pnl - b.pnl, render: (v: number) => <Tx v={v}>{formatSignedKRW(v)}</Tx> },
    { title: '수익률', dataIndex: 'pnlRate', align: 'right', width: 90, sorter: (a, b) => a.pnlRate - b.pnlRate, render: (v: number) => <Tx v={v}>{formatChangeRate(v)}</Tx> },
    { title: '비중', dataIndex: 'weight', align: 'right', width: 80, sorter: (a, b) => a.weight - b.weight, render: (v: number) => formatPercent(v) },
    { title: '당일손익', dataIndex: 'dayPnl', align: 'right', width: 120, sorter: (a, b) => a.dayPnl - b.dayPnl, render: (v: number) => <Tx v={v}>{formatSignedKRW(v)}</Tx> },
    { title: '가격소스', dataIndex: 'priceSource', align: 'center', width: 100, render: (v: PriceSource) => <Tag color={SRC_COLOR[v]} style={{ marginInlineEnd: 0 }}>{v}</Tag> },
    { title: '작업', key: 'act', fixed: 'right', align: 'center', width: 70, render: (_, p) => <Button size="small" type="link" onClick={(e) => { e.stopPropagation(); nav('order', p.code) }}>주문</Button> },
  ]

  return (
    <div className="flex flex-col gap-3">
      <Region title="계좌" empty={ACCOUNTS.length === 0} emptyText="등록된 계좌가 없습니다">
        <Row gutter={12}>
          {ACCOUNTS.map((a) => (
            <Col key={a.id} xs={24} md={12}>
              <Card size="small" hoverable onClick={() => setAccountId(a.id)} style={a.id === accountId ? { borderColor: token.colorPrimary, boxShadow: token.boxShadowTertiary } : undefined}>
                <div className="flex items-center justify-between">
                  <Space><Typography.Text strong>{a.name}</Typography.Text><ModeTag mode={a.mode} /><Tag style={{ marginInlineEnd: 0 }}>{a.type}</Tag></Space>
                  <Badge status={a.active ? 'success' : 'default'} text={a.active ? '활성' : '비활성'} />
                </div>
                <Typography.Text type="secondary" className="text-xs">{a.mode === 'LOCAL' ? '로컬 체결 엔진' : '한국투자증권 모의투자 연동'}</Typography.Text>
                <Row className="mt-2" gutter={12}>
                  <Col span={12}><Kpi title="예수금">{formatKRW(a.cash)}</Kpi></Col>
                  <Col span={12}><Kpi title="가용 예수금">{formatKRW(a.available)}</Kpi></Col>
                </Row>
              </Card>
            </Col>
          ))}
        </Row>
      </Region>
      <Region title={`${account.name} 요약`} rows={2}>
        <Row gutter={[16, 8]}>
          <Col xs={12} md={8} xl={4}><Kpi title="총자산">{formatKRW(pa.totalEquity)}</Kpi></Col>
          <Col xs={12} md={8} xl={3}><Kpi title="초기 자본">{formatKRW(pa.initialCapital)}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="예수금">{formatKRW(pa.cash)}</Kpi></Col>
          <Col xs={12} md={8} xl={4}><Kpi title="가용 예수금">{formatKRW(pa.available)}</Kpi></Col>
          <Col xs={12} md={8} xl={3}><Kpi title="평가금액">{formatKRW(pa.marketValue)}</Kpi></Col>
          <Col xs={12} md={8} xl={3}><Kpi title="미실현 손익"><Tx v={pa.unrealizedPnl}>{formatSignedKRW(pa.unrealizedPnl)}</Tx></Kpi></Col>
          <Col xs={12} md={8} xl={3}><Kpi title="실현 손익" sub={<>누적 수익률 <Tx v={pa.totalReturn}>{formatChangeRate(pa.totalReturn)}</Tx></>}><Tx v={pa.realizedPnl}>{formatSignedKRW(pa.realizedPnl)}</Tx></Kpi></Col>
        </Row>
      </Region>
      <Row gutter={12}>
        <Col xs={24} xl={17}>
          <Region title="포지션" empty={all.length === 0} emptyText="보유 포지션이 없습니다" bodyStyle={{ paddingTop: 8 }}
            extra={<Space>
              <Input.Search allowClear placeholder="종목명·코드" style={{ width: 160 }} size="small" onChange={(e) => setQ(e.target.value)} />
              <Select size="small" value={market} onChange={setMarket} style={{ width: 100 }} options={[{ value: 'ALL', label: '전체 시장' }, { value: 'KOSPI', label: 'KOSPI' }, { value: 'KOSDAQ', label: 'KOSDAQ' }, { value: 'NASDAQ', label: 'NASDAQ' }]} />
              <Button size="small" icon={<ReloadOutlined spin={refreshing} />} onClick={refresh}>새로고침</Button>
            </Space>}>
            <Table<Position> size="small" rowKey="code" columns={cols} dataSource={rows} pagination={false} loading={refreshing} scroll={{ x: 1250 }} sticky
              onRow={(p) => ({ onClick: () => setSelected(p.code) })}
              rowSelection={{ type: 'radio', selectedRowKeys: selected ? [selected] : [], onChange: (k) => setSelected(String(k[0])), columnWidth: 36 }}
              summary={() => (
                <Table.Summary fixed>
                  <Table.Summary.Row>
                    <Table.Summary.Cell index={0} colSpan={6}><strong>합계 ({rows.length}종목)</strong></Table.Summary.Cell>
                    <Table.Summary.Cell index={1} align="right"><strong>{formatKRW(sum((p) => p.marketValue))}</strong></Table.Summary.Cell>
                    <Table.Summary.Cell index={2} align="right"><Tx v={sum((p) => p.pnl)} strong>{formatSignedKRW(sum((p) => p.pnl))}</Tx></Table.Summary.Cell>
                    <Table.Summary.Cell index={3} align="right"><Tx v={sum((p) => p.pnl)} strong>{formatChangeRate(cost === 0 ? 0 : (sum((p) => p.pnl) / cost) * 100)}</Tx></Table.Summary.Cell>
                    <Table.Summary.Cell index={4} />
                    <Table.Summary.Cell index={5} align="right"><Tx v={sum((p) => p.dayPnl)} strong>{formatSignedKRW(sum((p) => p.dayPnl))}</Tx></Table.Summary.Cell>
                    <Table.Summary.Cell index={6} colSpan={2} />
                  </Table.Summary.Row>
                </Table.Summary>
              )} />
          </Region>
        </Col>
        <Col xs={24} xl={7}>
          <Region title={sel ? `${sel.name} 상세` : '선택 포지션'} empty={!sel} emptyText="표에서 포지션을 선택하세요">
            {sel && (() => {
              const s = getStock(sel.code)
              return (
                <Space orientation="vertical" className="w-full" size={12}>
                  <Descriptions column={1} size="small" colon={false} items={[
                    { key: 'a', label: '매입금액', children: formatKRW(sel.costBasis) },
                    { key: 'b', label: '평가금액', children: formatKRW(sel.marketValue) },
                    { key: 'c', label: '미실현 손익', children: <Tx v={sel.pnl}>{formatSignedKRW(sel.pnl)}</Tx> },
                    { key: 'd', label: '실현 손익', children: (() => { const r = symPnl.find((x) => x.code === sel.code)?.realizedPnl ?? 0; return <Tx v={r}>{formatSignedKRW(r)}</Tx> })() },
                    { key: 'e', label: '전략 자동 체결 비중', children: formatPercent(symPnl.find((x) => x.code === sel.code)?.strategyShare ?? 0) },
                  ]} />
                  <div><Typography.Text type="secondary">52주 고저 내 위치</Typography.Text><RangeBar price={sel.price} low={s.low52} high={s.high52} /></div>
                  <Button type="primary" block onClick={() => nav('order', sel.code)}>주문하기 ({formatInt(sel.qty)}주 보유)</Button>
                </Space>
              )
            })()}
          </Region>
        </Col>
      </Row>
    </div>
  )
}
