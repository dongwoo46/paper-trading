import { useMemo, useState } from 'react'
import type { ISODateString } from '@astryxdesign/core/Calendar'
import { Button } from '@astryxdesign/core/Button'
import { DateRangeInput, type DateRange } from '@astryxdesign/core/DateRangeInput'
import { Grid } from '@astryxdesign/core/Grid'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { Section } from '@astryxdesign/core/Section'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Tab, TabList } from '@astryxdesign/core/TabList'
import { Table, paginateData, useTablePagination, useTableRowExpansion, type TablePlugin } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { EXECUTIONS, ORDERS, SIGNAL_LOGS, STOCKS, STRATEGIES, getSymbolPnl, type Execution, type Order, type SymbolPnl } from '../shared/data'
import { ORDER_STATUS_LABEL, formatChangeRate, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatQty, formatSignedKRW } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, KpiCard, Num, OrderSourceToken, SideToken, StatusLabel, ToneText } from '../ui/common'
import { asRows, TOTAL, useSort, type Row } from '../ui/table'

const NOW = '2026-11-13'
const addDays = (d: string, n: number) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day + n)).toISOString().slice(0, 10) as ISODateString
}
const PRESETS: Record<string, number> = { today: 0, week: -7, month: -30, quarter: -90 }
const PAGE = 20

interface Filter {
  range: DateRange
  scope: string
  side: string
  source: string
  code: string
  status: string
  strategy: string
}
const initial: Filter = { range: { start: addDays(NOW, -90), end: NOW as ISODateString }, scope: 'selected', side: 'ALL', source: 'ALL', code: 'ALL', status: 'ALL', strategy: 'ALL' }

type ERow = Row<Execution> & { [TOTAL]?: boolean }
type ORow = Row<Order> & { [TOTAL]?: boolean }
type PRow = Row<SymbolPnl> & { [TOTAL]?: boolean }
const src = (x: { source?: string }) => x.source ?? 'MANUAL'

export function HistoryScreen() {
  const { accountId, demo, params } = useApp()
  const [draft, setDraft] = useState<Filter>({ ...initial, source: params.source ?? 'ALL' })
  const [applied, setApplied] = useState<Filter>(draft)
  const [preset, setPreset] = useState('quarter')
  const [tab, setTab] = useState('orders')
  const [pageO, setPageO] = useState(1)
  const [pageE, setPageE] = useState(1)
  const [expO, setExpO] = useState<Set<string>>(new Set())
  const [expE, setExpE] = useState<Set<string>>(new Set())
  const [exporting, setExporting] = useState(false)

  const inRange = (iso: string) => iso.slice(0, 10) >= applied.range.start && iso.slice(0, 10) <= applied.range.end
  const scopeOk = (a: string) => applied.scope === 'all' || a === accountId
  const common = (x: { side: string; code: string; accountId: string } & { source?: string; strategyId?: string }) =>
    scopeOk(x.accountId) && (applied.side === 'ALL' || x.side === applied.side) && (applied.source === 'ALL' || src(x) === applied.source) && (applied.code === 'ALL' || x.code === applied.code)

  const orders = useMemo(
    () => ORDERS.filter((o) => common(o) && inRange(o.createdAt) && (applied.status === 'ALL' || o.status === applied.status) && (applied.strategy === 'ALL' || o.strategyId === applied.strategy)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applied, accountId],
  )
  const execs = useMemo(() => EXECUTIONS.filter((e) => common(e) && inRange(e.executedAt)), [applied, accountId]) // eslint-disable-line react-hooks/exhaustive-deps
  const symbols = useMemo(() => getSymbolPnl(applied.scope === 'all' ? undefined : accountId).filter((r) => applied.code === 'ALL' || r.code === applied.code), [applied, accountId])

  const sortO = useSort<Order>('createdAt', 'descending', { createdAt: (r) => r.createdAt, name: (r) => r.name, qty: (r) => r.qty, filledQty: (r) => r.filledQty, limitPrice: (r) => r.limitPrice ?? 0, avgFillPrice: (r) => r.avgFillPrice ?? 0, fee: (r) => r.fee, id: (r) => r.id })
  const sortE = useSort<Execution>('executedAt', 'descending', { executedAt: (r) => r.executedAt, name: (r) => r.name, qty: (r) => r.qty, price: (r) => r.price, amount: (r) => r.amount, fee: (r) => r.fee, tax: (r) => r.tax, netAmount: (r) => r.netAmount, id: (r) => r.id })
  const sortP = useSort<SymbolPnl>('realizedPnl', 'descending', { name: (r) => r.name, tradeCount: (r) => r.tradeCount, buyQty: (r) => r.buyQty, sellQty: (r) => r.sellQty, buyAmount: (r) => r.buyAmount, sellAmount: (r) => r.sellAmount, fees: (r) => r.fees + r.taxes, realizedPnl: (r) => r.realizedPnl, realizedRate: (r) => r.realizedRate, unrealizedPnl: (r) => r.unrealizedPnl, strategyShare: (r) => r.strategyShare })

  const oTotal = { [TOTAL]: true, id: '합계', createdAt: '', qty: orders.reduce((a, o) => a + o.qty, 0), filledQty: orders.reduce((a, o) => a + o.filledQty, 0), fee: orders.reduce((a, o) => a + o.fee, 0) } as unknown as ORow
  const eTotal = { [TOTAL]: true, id: '합계', amount: execs.reduce((a, e) => a + e.amount, 0), fee: execs.reduce((a, e) => a + e.fee, 0), tax: execs.reduce((a, e) => a + e.tax, 0), netAmount: execs.reduce((a, e) => a + e.netAmount, 0) } as unknown as ERow
  const pTotal = { [TOTAL]: true, code: TOTAL, name: '합계', realizedPnl: symbols.reduce((a, r) => a + r.realizedPnl, 0), unrealizedPnl: symbols.reduce((a, r) => a + r.unrealizedPnl, 0) } as unknown as PRow

  const oRows = [...asRows(paginateData(sortO.apply(orders), pageO, PAGE)), ...(orders.length ? [oTotal] : [])] as ORow[]
  const eRows = [...asRows(paginateData(sortE.apply(execs), pageE, PAGE)), ...(execs.length ? [eTotal] : [])] as ERow[]
  const pRows = [...asRows(sortP.apply(symbols)), ...(symbols.length ? [pTotal] : [])] as PRow[]

  const buy = execs.filter((e) => e.side === 'BUY').reduce((a, e) => a + e.amount, 0)
  const sell = execs.filter((e) => e.side === 'SELL').reduce((a, e) => a + e.amount, 0)
  const autoAmt = execs.filter((e) => src(e) === 'STRATEGY').reduce((a, e) => a + e.amount, 0)
  const autoShare = buy + sell ? Math.round((autoAmt * 10000) / (buy + sell)) / 100 : 0
  const cost = execs.reduce((a, e) => a + e.fee + e.tax, 0)
  const net = execs.reduce((a, e) => a + e.netAmount, 0)

  const pagO = useTablePagination({ page: pageO, onPageChange: setPageO, totalItems: orders.length, pageSize: PAGE, variant: 'pages', align: 'end' }) as TablePlugin<any>
  const pagE = useTablePagination({ page: pageE, onPageChange: setPageE, totalItems: execs.length, pageSize: PAGE, variant: 'pages', align: 'end' }) as TablePlugin<any>
  const toggle = (set: (f: (s: Set<string>) => Set<string>) => void) => (k: string) => set((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const expOrders = useTableRowExpansion<ORow>({
    expandedKeys: expO, onToggle: toggle(setExpO), getRowKey: (r) => r.id, getRowLabel: (r) => r.id, getIsItemExpandable: (r) => !r[TOTAL], hasRowClickExpansion: true,
    renderExpanded: (r) => {
      const ex = EXECUTIONS.filter((e) => e.orderId === r.id)
      return (
        <VStack gap={1} padding={3}>
          {ex.length === 0 ? <Text color="secondary">체결 없음</Text> : ex.map((e) => (
            <HStack key={e.id} gap={4}><Text>{e.id}</Text><Text>{formatDateTime(e.executedAt)}</Text><Num>{formatQty(e.qty)}</Num><Num>{formatKRW(e.price)}</Num></HStack>
          ))}
        </VStack>
      )
    },
  }) as TablePlugin<any>
  const expExecs = useTableRowExpansion<ERow>({
    expandedKeys: expE, onToggle: toggle(setExpE), getRowKey: (r) => r.id, getRowLabel: (r) => r.id, getIsItemExpandable: (r) => !r[TOTAL], hasRowClickExpansion: true,
    renderExpanded: (r) => {
      const order = ORDERS.find((o) => o.id === r.orderId)
      const split = EXECUTIONS.filter((e) => e.orderId === r.orderId)
      const sig = SIGNAL_LOGS.find((l) => l.orderId === r.orderId)
      return (
        <VStack gap={2} padding={3}>
          {order && (
            <MetadataList orientation="horizontal">
              <MetadataListItem label="유형">{order.type}</MetadataListItem>
              <MetadataListItem label="조건">{order.condition}</MetadataListItem>
              <MetadataListItem label="주문수량">{formatQty(order.qty)}</MetadataListItem>
              <MetadataListItem label="지정가">{order.limitPrice === null ? '-' : formatKRW(order.limitPrice)}</MetadataListItem>
              <MetadataListItem label="상태">{ORDER_STATUS_LABEL[order.status]}</MetadataListItem>
              <MetadataListItem label="주문시각">{formatDateTime(order.createdAt)}</MetadataListItem>
            </MetadataList>
          )}
          <Text type="supporting">같은 주문의 분할 체결 {split.length}건</Text>
          {split.map((s) => <HStack key={s.id} gap={4}><Text>{s.id}</Text><Text>{formatDateTime(s.executedAt)}</Text><Num>{formatQty(s.qty)}</Num><Num>{formatKRW(s.price)}</Num></HStack>)}
          {src(r) === 'STRATEGY' && sig && <Text type="supporting">생성 signal: {sig.rule} · 지연 {formatMs(sig.latencyMs)}</Text>}
        </VStack>
      )
    },
  }) as TablePlugin<any>

  const apply = () => { setApplied(draft); setPageO(1); setPageE(1) }
  const reset = () => { setDraft(initial); setApplied(initial); setPreset('quarter'); setPageO(1); setPageE(1) }
  const choosePreset = (p: string) => { setPreset(p); setDraft((d) => ({ ...d, range: { start: addDays(NOW, PRESETS[p]), end: NOW as ISODateString } })) }
  const doExport = () => { setExporting(true); window.setTimeout(() => setExporting(false), 1200) }
  const count = tab === 'orders' ? orders.length : tab === 'execs' ? execs.length : symbols.length
  const bold = (r: { [TOTAL]?: boolean }, n: React.ReactNode) => (r[TOTAL] ? <Text weight="bold">{n}</Text> : n)
  const set = <K extends keyof Filter>(k: K) => (v: Filter[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const empty = count === 0

  return (
    <VStack gap={4} padding={4}>
      <Section padding={4}>
        <VStack gap={3}>
          <HStack gap={3} wrap="wrap" vAlign="end">
            <SegmentedControl size="sm" label="기간 프리셋" value={preset} onChange={choosePreset}>
              <SegmentedControlItem value="today" label="오늘" />
              <SegmentedControlItem value="week" label="1주" />
              <SegmentedControlItem value="month" label="1개월" />
              <SegmentedControlItem value="quarter" label="3개월" />
            </SegmentedControl>
            <DateRangeInput label="기간" value={draft.range} onChange={(v: DateRange | null) => v && setDraft((d) => ({ ...d, range: v }))} />
            <Selector label="계좌" value={draft.scope} onChange={set('scope')} options={[{ value: 'selected', label: '선택 계좌' }, { value: 'all', label: '전체 계좌' }]} width={130} />
            <Selector label="구분" value={draft.side} onChange={set('side')} options={[{ value: 'ALL', label: '전체' }, { value: 'BUY', label: '매수' }, { value: 'SELL', label: '매도' }]} width={110} />
            <Selector label="출처" value={draft.source} onChange={set('source')} options={[{ value: 'ALL', label: '전체' }, { value: 'MANUAL', label: '수동' }, { value: 'STRATEGY', label: '전략 자동' }]} width={120} />
            <Selector label="종목" hasSearch value={draft.code} onChange={set('code')} options={[{ value: 'ALL', label: '전체 종목' }, ...STOCKS.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))]} width={200} />
            {tab === 'orders' && (
              <>
                <Selector label="상태" value={draft.status} onChange={set('status')} options={['ALL', 'PENDING', 'PARTIAL', 'FILLED', 'CANCELLED', 'REJECTED'].map((v) => ({ value: v, label: v === 'ALL' ? '전체' : v }))} width={140} />
                {draft.source === 'STRATEGY' && <Selector label="전략" value={draft.strategy} onChange={set('strategy')} options={[{ value: 'ALL', label: '전략 전체' }, ...STRATEGIES.filter((s) => s.approval === 'OPERATING' || s.approval === 'INACTIVE').map((s) => ({ value: s.id, label: s.name }))]} width={230} />}
              </>
            )}
            <HStack gap={2}>
              <Button label="조회" variant="primary" onClick={apply} />
              <Button label="초기화" variant="ghost" onClick={reset} />
            </HStack>
          </HStack>
        </VStack>
      </Section>

      <Area title="요약" rows={2}>
        <Grid columns={{ minWidth: 170 }} gap={3}>
          <KpiCard label="체결 건수" value={`${formatInt(execs.length)}건`} />
          <KpiCard label="총 매수금액" value={formatKRW(buy)} />
          <KpiCard label="총 매도금액" value={formatKRW(sell)} />
          <KpiCard label="수수료 + 거래세" value={formatKRW(cost)} />
          <KpiCard label="순현금흐름" value={formatSignedKRW(net)} subValue={net} sub={net >= 0 ? '순유입' : '순유출'} />
          <KpiCard label="전략 자동 비중" value={formatPercent(autoShare)} sub="체결금액 기준" />
        </Grid>
      </Area>

      <VStack gap={2}>
        <TabList value={tab} onChange={setTab} hasDivider>
          <Tab value="orders" label="주문 이력" />
          <Tab value="execs" label="체결 이력" />
          <Tab value="symbols" label="종목별 손익" />
        </TabList>
        <Area
          title={tab === 'orders' ? '주문 이력' : tab === 'execs' ? '체결 이력' : '종목별 손익'}
          subtitle={`총 ${formatInt(count)}건`}
          rows={8}
          padded={false}
          isEmpty={empty}
          emptyText={tab === 'symbols' ? '집계할 체결이 없습니다' : '조건에 맞는 내역이 없습니다'}
          emptyAction={tab === 'symbols' ? undefined : { label: '필터 초기화', onClick: reset }}
          extra={
            <HStack gap={2} vAlign="center">
              <Text type="supporting">{formatInt(count)}건 내보내기</Text>
              <Button size="sm" label="CSV 내려받기" isLoading={exporting} isDisabled={empty || demo !== 'normal'} onClick={doExport} />
            </HStack>
          }
        >
          {tab === 'orders' && (
            <Table<ORow>
              density="compact"
              data={oRows}
              idKey="id"
              plugins={{ sortable: sortO.plugin, pagination: pagO, expansion: expOrders }}
              columns={[
                { key: 'id', header: '주문번호', sortable: true, renderCell: (r) => (r[TOTAL] ? <Text weight="bold">{`합계 (${formatInt(orders.length)}건)`}</Text> : r.id) },
                { key: 'createdAt', header: '주문시각', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : formatDateTime(r.createdAt)) },
                { key: 'name', header: '종목', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : r.name) },
                { key: 'side', header: '구분', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : <SideToken side={r.side} />) },
                { key: 'source', header: '출처', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : <OrderSourceToken source={r.source} />) },
                { key: 'strategyName', header: '전략명', renderCell: (r) => (r[TOTAL] ? '' : src(r) === 'STRATEGY' ? (r.strategyName ?? '-') : '-') },
                { key: 'type', header: '유형', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : r.type) },
                { key: 'condition', header: '조건', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : r.condition) },
                { key: 'qty', header: '주문수량', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatInt(r.qty)}</Num>) },
                { key: 'filledQty', header: '체결수량', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatInt(r.filledQty)}</Num>) },
                { key: 'limitPrice', header: '지정가', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : r.limitPrice === null ? '-' : <Num>{formatKRW(r.limitPrice)}</Num>) },
                { key: 'avgFillPrice', header: '평균체결가', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : r.avgFillPrice === null ? '-' : <Num>{formatKRW(r.avgFillPrice)}</Num>) },
                { key: 'fee', header: '수수료', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatKRW(r.fee)}</Num>) },
                { key: 'status', header: '상태', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : <StatusLabel status={r.status} />) },
                { key: 'rejectReason', header: '사유', renderCell: (r) => (r[TOTAL] ? '' : r.status === 'REJECTED' ? (r.rejectReason ?? '-') : '') },
              ]}
            />
          )}
          {tab === 'execs' && (
            <Table<ERow>
              density="compact"
              data={eRows}
              idKey="id"
              plugins={{ sortable: sortE.plugin, pagination: pagE, expansion: expExecs }}
              columns={[
                { key: 'id', header: '체결번호', sortable: true, renderCell: (r) => (r[TOTAL] ? <Text weight="bold">{`합계 (${formatInt(execs.length)}건)`}</Text> : r.id) },
                { key: 'executedAt', header: '체결일시', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : formatDateTime(r.executedAt)) },
                { key: 'name', header: '종목', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <VStack gap={0}><Text weight="medium">{r.name}</Text><Text type="supporting">{r.code}</Text></VStack>) },
                { key: 'side', header: '구분', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : <SideToken side={r.side} />) },
                { key: 'source', header: '출처', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : <OrderSourceToken source={r.source} />) },
                { key: 'strategyName', header: '전략명', renderCell: (r) => (r[TOTAL] ? '' : src(r) === 'STRATEGY' ? (r.strategyName ?? '-') : '-') },
                { key: 'qty', header: '수량', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '-' : <Num>{formatQty(r.qty)}</Num>) },
                { key: 'price', header: '체결가', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatKRW(r.price)}</Num>) },
                { key: 'amount', header: '체결금액', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatKRW(r.amount)}</Num>) },
                { key: 'fee', header: '수수료', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatKRW(r.fee)}</Num>) },
                { key: 'tax', header: '거래세', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatKRW(r.tax)}</Num>) },
                { key: 'netAmount', header: '정산금액', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.netAmount} weight={r[TOTAL] ? 'bold' : undefined}>{formatSignedKRW(r.netAmount)}</ToneText> },
                { key: 'orderId', header: '주문번호', renderCell: (r) => (r[TOTAL] ? '' : <Text color="accent">{r.orderId}</Text>) },
                { key: 'accountId', header: '계좌', renderCell: (r) => (r[TOTAL] ? '' : r.accountId) },
              ]}
            />
          )}
          {tab === 'symbols' && (
            <Table<PRow>
              density="compact"
              data={pRows}
              idKey="code"
              plugins={{ sortable: sortP.plugin }}
              columns={[
                { key: 'name', header: '종목', sortable: true, renderCell: (r) => (r[TOTAL] ? <Text weight="bold">합계</Text> : r.name) },
                { key: 'tradeCount', header: '거래 수', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{r.tradeCount}</Num>) },
                { key: 'buyQty', header: '매수수량', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatInt(r.buyQty)}</Num>) },
                { key: 'sellQty', header: '매도수량', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatInt(r.sellQty)}</Num>) },
                { key: 'buyAmount', header: '매수금액', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatKRW(r.buyAmount)}</Num>) },
                { key: 'sellAmount', header: '매도금액', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatKRW(r.sellAmount)}</Num>) },
                { key: 'fees', header: '수수료+거래세', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatKRW(r.fees + r.taxes)}</Num>) },
                { key: 'realizedPnl', header: '실현 손익', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.realizedPnl} weight={r[TOTAL] ? 'bold' : undefined}>{formatSignedKRW(r.realizedPnl)}</ToneText> },
                { key: 'realizedRate', header: '실현 수익률', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <ToneText value={r.realizedRate}>{formatChangeRate(r.realizedRate)}</ToneText>) },
                { key: 'unrealizedPnl', header: '미실현 손익', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.unrealizedPnl} weight={r[TOTAL] ? 'bold' : undefined}>{formatSignedKRW(r.unrealizedPnl)}</ToneText> },
                { key: 'strategyShare', header: '전략 자동 비중', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatPercent(r.strategyShare)}</Num>) },
              ]}
            />
          )}
        </Area>
      </VStack>
    </VStack>
  )
}
