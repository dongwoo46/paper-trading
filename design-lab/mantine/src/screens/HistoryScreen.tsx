import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Badge, Box, Button, Group, Loader, Pagination, Paper, Select, SegmentedControl, SimpleGrid, Stack, Table, Tabs, Text } from '@mantine/core'
import { DatePickerInput, type DatesRangeValue } from '@mantine/dates'
import { IconDownload } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { Area, Delta, Kpi, KpiSkeleton, SideBadge, SortTh, SourceBadge, StatusBadge } from '../ui'
import { TOTAL_ROW_STYLE, useSort } from '../uiUtil'
import {
  ACCOUNTS, EXECUTIONS, FIXED_NOW, getSymbolPnl, ORDERS, SIGNAL_LOGS, STOCKS, STRATEGIES, type Execution, type Order, type OrderStatus, type SymbolPnl,
} from '../shared/data'
import { formatChangeRate, formatDateTime, formatInt, formatKRW, formatPercent, formatQty, formatSignedKRW } from '../shared/format'

const PAGE = 20
const EXPORT_MS = 1200
const TODAY = FIXED_NOW.slice(0, 10)
const PRESETS: Record<string, number> = { today: 0, w1: 7, m1: 30, m3: 90 }
const shift = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10)
const STATUS_OPTS = ['전체', 'PENDING', 'PARTIAL', 'FILLED', 'CANCELLED', 'REJECTED']

interface Filter { from: string; to: string; acct: 'SEL' | 'ALL'; side: string; src: string; code: string | null; status: string; strategy: string | null }
const DEFAULT: Filter = { from: shift(TODAY, 90), to: TODAY, acct: 'SEL', side: 'ALL', src: 'ALL', code: null, status: '전체', strategy: null }
const accName = (id: string) => ACCOUNTS.find((a) => a.id === id)?.name ?? id
const srcOf = (x: { source?: string }) => x.source ?? 'MANUAL'

const O_GET: Record<string, (o: Order) => number | string> = {
  createdAt: (o) => o.createdAt, qty: (o) => o.qty, filledQty: (o) => o.filledQty, limitPrice: (o) => o.limitPrice ?? -1, avgFillPrice: (o) => o.avgFillPrice ?? -1, fee: (o) => o.fee,
}
const E_GET: Record<string, (e: Execution) => number | string> = {
  executedAt: (e) => e.executedAt, qty: (e) => e.qty, price: (e) => e.price, amount: (e) => e.amount, fee: (e) => e.fee, tax: (e) => e.tax, netAmount: (e) => e.netAmount,
}
const S_GET: Record<string, (r: SymbolPnl) => number | string> = {
  tradeCount: (r) => r.tradeCount, buyQty: (r) => r.buyQty, sellQty: (r) => r.sellQty, buyAmount: (r) => r.buyAmount, sellAmount: (r) => r.sellAmount,
  cost: (r) => r.fees + r.taxes, realizedPnl: (r) => r.realizedPnl, realizedRate: (r) => r.realizedRate, unrealizedPnl: (r) => r.unrealizedPnl, strategyShare: (r) => r.strategyShare,
}

export default function HistoryScreen() {
  const { accountId, demo, setDemo } = useApp()
  const [draft, setDraft] = useState<Filter>(DEFAULT)
  const [f, setF] = useState<Filter>(DEFAULT)
  const [preset, setPreset] = useState('m3')
  const [tab, setTab] = useState('orders')

  const inScope = (acc: string, d: string, side: string, source: string | undefined, code: string, stId?: string) =>
    (f.acct === 'ALL' || acc === accountId) && d.slice(0, 10) >= f.from && d.slice(0, 10) <= f.to && (f.side === 'ALL' || side === f.side)
    && (f.src === 'ALL' || (source ?? 'MANUAL') === f.src) && (!f.code || code === f.code) && (!f.strategy || stId === f.strategy)
  const execs = useMemo(() => EXECUTIONS.filter((e) => inScope(e.accountId, e.executedAt, e.side, e.source, e.code, e.strategyId)), [f, accountId]) // eslint-disable-line
  const orders = useMemo(() => ORDERS.filter((o) => inScope(o.accountId, o.createdAt, o.side, o.source, o.code, o.strategyId) && (f.status === '전체' || o.status === (f.status as OrderStatus))), [f, accountId]) // eslint-disable-line
  const pnl = useMemo(() => getSymbolPnl(f.acct === 'ALL' ? undefined : accountId).filter((r) => !f.code || r.code === f.code), [f, accountId])

  const sum = execs.reduce((a, e) => ({
    fee: a.fee + e.fee, tax: a.tax + e.tax, net: a.net + e.netAmount, buy: a.buy + (e.side === 'BUY' ? e.amount : 0), sell: a.sell + (e.side === 'SELL' ? e.amount : 0),
    strat: a.strat + (srcOf(e) === 'STRATEGY' ? e.amount : 0), all: a.all + e.amount,
  }), { fee: 0, tax: 0, net: 0, buy: 0, sell: 0, strat: 0, all: 0 })
  const stratShare = sum.all === 0 ? 0 : Math.round((sum.strat * 10000) / sum.all) / 100

  const applyPreset = (v: string) => { setPreset(v); setDraft({ ...draft, from: shift(TODAY, PRESETS[v]), to: TODAY }) }
  const reset = () => { setDraft(DEFAULT); setF(DEFAULT); setPreset('m3'); setDemo('ready') }
  const range: DatesRangeValue<string> = [draft.from, draft.to]
  const empty = demo === 'empty'
  const show = (n: number) => formatInt(empty ? 0 : n)

  return (
    <Stack gap="sm">
      <Paper p="sm">
        <Group align="flex-end" gap="sm" wrap="wrap">
          <div>
            <Text size="xs" c="dimmed" mb={2}>기간</Text>
            <Group gap="xs" wrap="nowrap">
              <DatePickerInput type="range" size="xs" w={220} valueFormat="YYYY-MM-DD" value={range} aria-label="기간" maxDate={TODAY}
                onChange={(v) => { if (v[0] && v[1]) setDraft({ ...draft, from: v[0], to: v[1] }) }} />
              <SegmentedControl value={preset} onChange={applyPreset} data={[{ value: 'today', label: '오늘' }, { value: 'w1', label: '1주' }, { value: 'm1', label: '1개월' }, { value: 'm3', label: '3개월' }]} />
            </Group>
          </div>
          <div><Text size="xs" c="dimmed" mb={2}>계좌</Text>
            <SegmentedControl value={draft.acct} onChange={(v) => setDraft({ ...draft, acct: v as Filter['acct'] })} data={[{ value: 'ALL', label: '전체' }, { value: 'SEL', label: '선택 계좌' }]} /></div>
          <div><Text size="xs" c="dimmed" mb={2}>구분</Text>
            <SegmentedControl value={draft.side} onChange={(v) => setDraft({ ...draft, side: v })} data={[{ value: 'ALL', label: '전체' }, { value: 'BUY', label: '매수' }, { value: 'SELL', label: '매도' }]} /></div>
          <div><Text size="xs" c="dimmed" mb={2}>출처</Text>
            <SegmentedControl value={draft.src} onChange={(v) => setDraft({ ...draft, src: v, strategy: v === 'STRATEGY' ? draft.strategy : null })} data={[{ value: 'ALL', label: '전체' }, { value: 'MANUAL', label: '수동' }, { value: 'STRATEGY', label: '전략 자동' }]} /></div>
          <Select label="종목" size="xs" w={170} searchable clearable placeholder="전체" value={draft.code} onChange={(v) => setDraft({ ...draft, code: v })}
            nothingFoundMessage="검색 결과가 없습니다" data={STOCKS.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))} />
          {tab === 'orders' && (
            <>
              <Select label="상태" size="xs" w={130} allowDeselect={false} value={draft.status} onChange={(v) => setDraft({ ...draft, status: v ?? '전체' })} data={STATUS_OPTS} />
              {draft.src === 'STRATEGY' && (
                <Select label="전략" size="xs" w={200} clearable placeholder="전체" value={draft.strategy} onChange={(v) => setDraft({ ...draft, strategy: v })}
                  data={STRATEGIES.filter((s) => ORDERS.some((o) => o.strategyId === s.id)).map((s) => ({ value: s.id, label: s.name }))} />
              )}
            </>
          )}
          <Group gap="xs"><Button onClick={() => setF(draft)}>조회</Button><Button variant="default" onClick={reset}>초기화</Button></Group>
        </Group>
      </Paper>

      <SimpleGrid cols={{ base: 2, sm: 3, xl: 6 }} spacing="sm">
        {demo === 'loading' ? Array.from({ length: 6 }, (_, i) => <KpiSkeleton key={i} />) : (
          <>
            <Kpi label="체결 건수" value={`${show(execs.length)}건`} />
            <Kpi label="총 매수금액" value={formatKRW(empty ? 0 : sum.buy)} />
            <Kpi label="총 매도금액" value={formatKRW(empty ? 0 : sum.sell)} />
            <Kpi label="수수료+거래세" value={formatKRW(empty ? 0 : sum.fee + sum.tax)} />
            <Kpi label="순현금흐름" value={<Delta value={sum.net} text={formatSignedKRW(empty ? 0 : sum.net)} />} />
            <Kpi label="전략 자동 비중" value={formatPercent(empty ? 0 : stratShare)} hint="체결금액 기준" />
          </>
        )}
      </SimpleGrid>

      <Tabs value={tab} onChange={(v) => setTab(v ?? 'orders')} keepMounted={false}>
        <Tabs.List mb="sm"><Tabs.Tab value="orders">주문 이력</Tabs.Tab><Tabs.Tab value="execs">체결 이력</Tabs.Tab><Tabs.Tab value="pnl">종목별 손익</Tabs.Tab></Tabs.List>
        <Tabs.Panel value="orders"><OrdersTab rows={orders} onReset={reset} /></Tabs.Panel>
        <Tabs.Panel value="execs"><ExecsTab rows={execs} sum={sum} onReset={reset} /></Tabs.Panel>
        <Tabs.Panel value="pnl"><PnlTab rows={pnl} onReset={reset} /></Tabs.Panel>
      </Tabs>
    </Stack>
  )
}

function ExportButton({ count, disabled }: { count: number; disabled: boolean }) {
  const [busy, setBusy] = useState(false)
  return (
    <Group gap="xs">
      <Text size="xs" c="dimmed">{formatInt(count)}건 내보내기</Text>
      <Button variant="default" leftSection={busy ? <Loader size={12} /> : <IconDownload size={14} />} disabled={busy || disabled}
        onClick={() => { setBusy(true); window.setTimeout(() => setBusy(false), EXPORT_MS) }}>{busy ? '내려받는 중…' : 'CSV 내려받기'}</Button>
    </Group>
  )
}

function Pager({ total, page, setPage }: { total: number; page: number; setPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE))
  return (
    <Group justify="space-between" p="sm" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
      <Text size="xs" c="dimmed">총 {formatInt(total)}건 · {Math.min(page, pages)}/{pages} 페이지 (페이지당 {PAGE}건)</Text>
      <Pagination size="sm" total={pages} value={Math.min(page, pages)} onChange={setPage} withEdges />
    </Group>
  )
}

function EmptyBox({ text, onReset }: { text: string; onReset?: () => void }) {
  return <Stack align="center" gap="xs" p="xl"><Text size="sm" c="dimmed">{text}</Text>{onReset && <Button variant="default" onClick={onReset}>필터 초기화</Button>}</Stack>
}

function StrategyName({ x }: { x: { source?: string; strategyName?: string } }) {
  return <>{srcOf(x) === 'STRATEGY' ? x.strategyName : '-'}</>
}

function OrdersTab({ rows, onReset }: { rows: Order[]; onReset: () => void }) {
  const { demo, setDemo } = useApp()
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)
  const { sorted, key, dir, toggle } = useSort(rows, 'createdAt', 'desc', O_GET)
  const th = { sortKey: key, dir, onSort: toggle }
  const view = sorted.slice((Math.min(page, Math.ceil(sorted.length / PAGE) || 1) - 1) * PAGE).slice(0, PAGE)
  const t = rows.reduce((a, o) => ({ qty: a.qty + o.qty, filled: a.filled + o.filledQty, fee: a.fee + o.fee }), { qty: 0, filled: 0, fee: 0 })
  return (
    <Area title="주문 이력" flush emptyText="조건에 맞는 내역이 없습니다" emptyAction={<Button variant="default" onClick={onReset}>필터 초기화</Button>} onRetry={() => setDemo('ready')}
      extra={<ExportButton count={rows.length} disabled={rows.length === 0 || demo === 'empty'} />}>
      {rows.length === 0 ? <EmptyBox text="조건에 맞는 내역이 없습니다" onReset={onReset} /> : (
        <>
          <Table.ScrollContainer minWidth={1500} h={560}>
            <Table>
              <Table.Thead><Table.Tr>
                <Table.Th>주문번호</Table.Th><SortTh label="주문시각" k="createdAt" align="left" {...th} /><Table.Th>종목</Table.Th><Table.Th ta="center">구분</Table.Th>
                <Table.Th ta="center">출처</Table.Th><Table.Th>전략명</Table.Th><Table.Th ta="center">유형</Table.Th><Table.Th ta="center">조건</Table.Th>
                <SortTh label="주문수량" k="qty" {...th} /><SortTh label="체결수량" k="filledQty" {...th} /><SortTh label="지정가" k="limitPrice" {...th} />
                <SortTh label="평균체결가" k="avgFillPrice" {...th} /><SortTh label="수수료" k="fee" {...th} /><Table.Th ta="center">상태</Table.Th><Table.Th>사유</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {view.map((o) => (
                  <Fragment key={o.id}>
                    <Table.Tr onClick={() => setOpen(open === o.id ? null : o.id)} style={{ cursor: 'pointer' }} bg={open === o.id ? 'var(--mantine-color-indigo-light)' : undefined}>
                      <Table.Td>{o.id}</Table.Td><Table.Td>{formatDateTime(o.createdAt)}</Table.Td>
                      <Table.Td><Text size="xs" fw={600}>{o.name}</Text><Text size="xs" c="dimmed">{o.code}</Text></Table.Td>
                      <Table.Td ta="center"><SideBadge side={o.side} /></Table.Td><Table.Td ta="center"><SourceBadge source={o.source} /></Table.Td>
                      <Table.Td><StrategyName x={o} /></Table.Td>
                      <Table.Td ta="center">{o.type === 'LIMIT' ? '지정가' : '시장가'}</Table.Td><Table.Td ta="center">{o.condition}</Table.Td>
                      <Table.Td ta="right">{formatInt(o.qty)}</Table.Td><Table.Td ta="right">{formatInt(o.filledQty)}</Table.Td>
                      <Table.Td ta="right">{o.limitPrice === null ? '-' : formatKRW(o.limitPrice)}</Table.Td><Table.Td ta="right">{o.avgFillPrice === null ? '-' : formatKRW(o.avgFillPrice)}</Table.Td>
                      <Table.Td ta="right">{formatKRW(o.fee)}</Table.Td><Table.Td ta="center"><StatusBadge status={o.status} /></Table.Td>
                      <Table.Td>{o.status === 'REJECTED' ? (o.rejectReason ?? '-') : ''}</Table.Td>
                    </Table.Tr>
                    {open === o.id && (
                      <Table.Tr><Table.Td colSpan={15} bg="var(--mantine-color-default-hover)">
                        <Text size="xs" c="dimmed" mb={2}>연결 체결</Text>
                        {EXECUTIONS.filter((e) => e.orderId === o.id).length === 0 ? <Text size="xs">체결 없음</Text> :
                          EXECUTIONS.filter((e) => e.orderId === o.id).map((e) => (
                            <Group key={e.id} gap="xs"><Badge color="gray" size="xs">{e.id}</Badge><Text size="xs">{formatDateTime(e.executedAt)} · {formatQty(e.qty)} @ {formatKRW(e.price)}</Text></Group>
                          ))}
                      </Table.Td></Table.Tr>
                    )}
                  </Fragment>
                ))}
              </Table.Tbody>
              <Table.Tfoot>
                <Table.Tr style={TOTAL_ROW_STYLE}>
                  <Table.Td colSpan={8}>합계 · 주문 {formatInt(rows.length)}건</Table.Td>
                  <Table.Td ta="right">{formatInt(t.qty)}</Table.Td><Table.Td ta="right">{formatInt(t.filled)}</Table.Td><Table.Td colSpan={2} />
                  <Table.Td ta="right">{formatKRW(t.fee)}</Table.Td><Table.Td colSpan={2} />
                </Table.Tr>
              </Table.Tfoot>
            </Table>
          </Table.ScrollContainer>
          <Pager total={rows.length} page={page} setPage={setPage} />
        </>
      )}
    </Area>
  )
}

function ExecsTab({ rows, sum, onReset }: { rows: Execution[]; sum: { fee: number; tax: number; net: number; all: number }; onReset: () => void }) {
  const { demo, setDemo } = useApp()
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)
  const { sorted, key, dir, toggle } = useSort(rows, 'executedAt', 'desc', E_GET)
  const th = { sortKey: key, dir, onSort: toggle }
  const view = sorted.slice((Math.min(page, Math.ceil(sorted.length / PAGE) || 1) - 1) * PAGE).slice(0, PAGE)
  return (
    <Area title="체결 이력" flush emptyText="조건에 맞는 내역이 없습니다" emptyAction={<Button variant="default" onClick={onReset}>필터 초기화</Button>} onRetry={() => setDemo('ready')}
      extra={<ExportButton count={rows.length} disabled={rows.length === 0 || demo === 'empty'} />}>
      {rows.length === 0 ? <EmptyBox text="조건에 맞는 내역이 없습니다" onReset={onReset} /> : (
        <>
          <Table.ScrollContainer minWidth={1500} h={560}>
            <Table>
              <Table.Thead><Table.Tr>
                <Table.Th>체결번호</Table.Th><SortTh label="체결일시" k="executedAt" align="left" {...th} /><Table.Th>종목</Table.Th><Table.Th ta="center">구분</Table.Th>
                <Table.Th ta="center">출처</Table.Th><Table.Th>전략명</Table.Th><SortTh label="수량" k="qty" {...th} /><SortTh label="체결가" k="price" {...th} />
                <SortTh label="체결금액" k="amount" {...th} /><SortTh label="수수료" k="fee" {...th} /><SortTh label="거래세" k="tax" {...th} /><SortTh label="정산금액" k="netAmount" {...th} />
                <Table.Th>주문번호</Table.Th><Table.Th>계좌</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {view.map((e) => (
                  <Fragment key={e.id}>
                    <Table.Tr onClick={() => setOpen(open === e.id ? null : e.id)} style={{ cursor: 'pointer' }} bg={open === e.id ? 'var(--mantine-color-indigo-light)' : undefined}>
                      <Table.Td>{e.id}</Table.Td><Table.Td>{formatDateTime(e.executedAt)}</Table.Td>
                      <Table.Td><Text size="xs" fw={600}>{e.name}</Text><Text size="xs" c="dimmed">{e.code}</Text></Table.Td>
                      <Table.Td ta="center"><SideBadge side={e.side} /></Table.Td><Table.Td ta="center"><SourceBadge source={e.source} /></Table.Td><Table.Td><StrategyName x={e} /></Table.Td>
                      <Table.Td ta="right">{formatInt(e.qty)}</Table.Td><Table.Td ta="right">{formatKRW(e.price)}</Table.Td><Table.Td ta="right">{formatKRW(e.amount)}</Table.Td>
                      <Table.Td ta="right">{formatKRW(e.fee)}</Table.Td><Table.Td ta="right">{formatKRW(e.tax)}</Table.Td>
                      <Table.Td ta="right"><Delta value={e.netAmount} text={formatSignedKRW(e.netAmount)} /></Table.Td>
                      <Table.Td><Text size="xs" c="indigo" td="underline">{e.orderId}</Text></Table.Td><Table.Td>{accName(e.accountId)}</Table.Td>
                    </Table.Tr>
                    {open === e.id && <ExecExpanded e={e} />}
                  </Fragment>
                ))}
              </Table.Tbody>
              <Table.Tfoot>
                <Table.Tr style={TOTAL_ROW_STYLE}>
                  <Table.Td colSpan={8}>합계 · {formatInt(rows.length)}건 (필터 전체)</Table.Td>
                  <Table.Td ta="right">{formatKRW(sum.all)}</Table.Td><Table.Td ta="right">{formatKRW(sum.fee)}</Table.Td><Table.Td ta="right">{formatKRW(sum.tax)}</Table.Td>
                  <Table.Td ta="right"><Delta value={sum.net} text={formatSignedKRW(sum.net)} /></Table.Td><Table.Td colSpan={2} />
                </Table.Tr>
              </Table.Tfoot>
            </Table>
          </Table.ScrollContainer>
          <Pager total={rows.length} page={page} setPage={setPage} />
        </>
      )}
    </Area>
  )
}

function ExecExpanded({ e }: { e: Execution }) {
  const order = ORDERS.find((o) => o.id === e.orderId)
  const siblings = EXECUTIONS.filter((x) => x.orderId === e.orderId)
  const sig = SIGNAL_LOGS.find((s) => s.orderId === e.orderId)
  const cell = (k: string, v: ReactNode) => <Box><Text size="xs" c="dimmed">{k}</Text><Text size="xs" fw={600} component="div">{v}</Text></Box>
  return (
    <Table.Tr><Table.Td colSpan={14} bg="var(--mantine-color-default-hover)">
      <Group align="flex-start" gap="xl" wrap="wrap">
        {order && (
          <SimpleGrid cols={3} spacing="md">
            {cell('주문 유형 / 조건', `${order.type === 'LIMIT' ? '지정가' : '시장가'} / ${order.condition}`)}{cell('주문수량', formatQty(order.qty))}
            {cell('지정가', order.limitPrice === null ? '-' : formatKRW(order.limitPrice))}{cell('상태', <StatusBadge status={order.status} />)}{cell('주문시각', formatDateTime(order.createdAt))}
          </SimpleGrid>
        )}
        <Box>
          <Text size="xs" c="dimmed" mb={2}>같은 주문의 분할 체결 {siblings.length}건</Text>
          {siblings.map((s) => <Group key={s.id} gap="xs"><Badge color={s.id === e.id ? 'indigo' : 'gray'} size="xs">{s.id}</Badge><Text size="xs">{formatDateTime(s.executedAt)} · {formatQty(s.qty)} @ {formatKRW(s.price)}</Text></Group>)}
        </Box>
        {srcOf(e) === 'STRATEGY' && sig && <Box><Text size="xs" c="dimmed" mb={2}>생성 signal</Text><Text size="xs" fw={600}>{sig.rule} · 지연 {sig.latencyMs}ms</Text></Box>}
      </Group>
    </Table.Td></Table.Tr>
  )
}

function PnlTab({ rows, onReset }: { rows: SymbolPnl[]; onReset: () => void }) {
  const { demo, setDemo } = useApp()
  const { sorted, key, dir, toggle } = useSort(rows, 'realizedPnl', 'desc', S_GET)
  const th = { sortKey: key, dir, onSort: toggle }
  const real = rows.reduce((a, r) => a + r.realizedPnl, 0)
  const unreal = rows.reduce((a, r) => a + r.unrealizedPnl, 0)
  return (
    <Area title="종목별 손익" flush emptyText="집계할 체결이 없습니다" onRetry={() => setDemo('ready')} extra={<ExportButton count={rows.length} disabled={rows.length === 0 || demo === 'empty'} />}>
      {rows.length === 0 ? <EmptyBox text="집계할 체결이 없습니다" onReset={onReset} /> : (
        <Table.ScrollContainer minWidth={1200}>
          <Table>
            <Table.Thead><Table.Tr>
              <Table.Th>종목</Table.Th><SortTh label="거래 수" k="tradeCount" {...th} /><SortTh label="매수수량" k="buyQty" {...th} /><SortTh label="매도수량" k="sellQty" {...th} />
              <SortTh label="매수금액" k="buyAmount" {...th} /><SortTh label="매도금액" k="sellAmount" {...th} /><SortTh label="수수료+거래세" k="cost" {...th} />
              <SortTh label="실현 손익" k="realizedPnl" {...th} /><SortTh label="실현 수익률" k="realizedRate" {...th} /><SortTh label="미실현 손익" k="unrealizedPnl" {...th} />
              <SortTh label="전략 자동 비중" k="strategyShare" {...th} />
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {sorted.map((r) => (
                <Table.Tr key={r.code}>
                  <Table.Td><Text size="xs" fw={600}>{r.name}</Text><Text size="xs" c="dimmed">{r.code}</Text></Table.Td>
                  <Table.Td ta="right">{formatInt(r.tradeCount)}</Table.Td><Table.Td ta="right">{formatInt(r.buyQty)}</Table.Td><Table.Td ta="right">{formatInt(r.sellQty)}</Table.Td>
                  <Table.Td ta="right">{formatKRW(r.buyAmount)}</Table.Td><Table.Td ta="right">{formatKRW(r.sellAmount)}</Table.Td><Table.Td ta="right">{formatKRW(r.fees + r.taxes)}</Table.Td>
                  <Table.Td ta="right"><Delta value={r.realizedPnl} text={formatSignedKRW(r.realizedPnl)} /></Table.Td>
                  <Table.Td ta="right"><Delta value={r.realizedRate} text={formatChangeRate(r.realizedRate)} /></Table.Td>
                  <Table.Td ta="right"><Delta value={r.unrealizedPnl} text={formatSignedKRW(r.unrealizedPnl)} /></Table.Td>
                  <Table.Td ta="right">{formatPercent(r.strategyShare)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
            <Table.Tfoot>
              <Table.Tr style={TOTAL_ROW_STYLE}>
                <Table.Td colSpan={7}>합계</Table.Td>
                <Table.Td ta="right"><Delta value={real} text={formatSignedKRW(real)} /></Table.Td><Table.Td />
                <Table.Td ta="right"><Delta value={unreal} text={formatSignedKRW(unreal)} /></Table.Td><Table.Td />
              </Table.Tr>
            </Table.Tfoot>
          </Table>
        </Table.ScrollContainer>
      )}
    </Area>
  )
}
