import { ACCOUNTS, EXECUTIONS, ORDERS, SIGNAL_LOGS, type Execution, type Order, type SymbolPnl } from '@/shared/data'
import { formatChangeRate, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatQty, formatSignedKRW } from '@/shared/format'
import { OriginBadge, SideBadge, StatusBadge, ToneText, type Column } from '@/components/kit'

const accountName = (id: string) => ACCOUNTS.find((a) => a.id === id)?.name ?? id
const typeLabel = (o: Pick<Order, 'type'>) => (o.type === 'LIMIT' ? '지정가' : '시장가')
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export const orderColumns: Column<Order>[] = [
  { key: 'id', header: '주문번호', cell: (o) => o.id },
  { key: 'at', header: '주문시각', cell: (o) => formatDateTime(o.createdAt), sort: (a, b) => cmp(a.createdAt, b.createdAt) },
  { key: 'name', header: '종목', cell: (o) => o.name, sort: (a, b) => a.name.localeCompare(b.name) },
  { key: 'side', header: '구분', align: 'center', cell: (o) => <SideBadge side={o.side} /> },
  { key: 'origin', header: '출처', align: 'center', cell: (o) => <OriginBadge order={o} /> },
  { key: 'strategy', header: '전략명', cell: (o) => (o.source === 'STRATEGY' ? (o.strategyName ?? '-') : '-') },
  { key: 'type', header: '유형', align: 'center', cell: typeLabel },
  { key: 'cond', header: '조건', align: 'center', cell: (o) => o.condition },
  { key: 'qty', header: '주문수량', align: 'right', cell: (o) => formatQty(o.qty), sort: (a, b) => a.qty - b.qty },
  { key: 'filled', header: '체결수량', align: 'right', cell: (o) => formatQty(o.filledQty), sort: (a, b) => a.filledQty - b.filledQty },
  { key: 'limit', header: '지정가', align: 'right', cell: (o) => (o.limitPrice === null ? '-' : formatKRW(o.limitPrice)) },
  { key: 'avg', header: '평균체결가', align: 'right', cell: (o) => (o.avgFillPrice === null ? '-' : formatKRW(o.avgFillPrice)) },
  { key: 'fee', header: '수수료', align: 'right', cell: (o) => formatKRW(o.fee), sort: (a, b) => a.fee - b.fee },
  { key: 'status', header: '상태', align: 'center', cell: (o) => <StatusBadge status={o.status} /> },
  { key: 'reason', header: '사유', cell: (o) => (o.status === 'REJECTED' ? (o.rejectReason ?? '-') : '') },
]

export const execColumns: Column<Execution>[] = [
  { key: 'id', header: '체결번호', cell: (e) => e.id },
  { key: 'at', header: '체결일시', cell: (e) => formatDateTime(e.executedAt), sort: (a, b) => cmp(a.executedAt, b.executedAt) },
  {
    key: 'stock',
    header: '종목',
    cell: (e) => (
      <span className="grid leading-tight">
        <span className="font-medium">{e.name}</span>
        <span className="text-[11px] text-muted-foreground">{e.code}</span>
      </span>
    ),
    sort: (a, b) => a.name.localeCompare(b.name),
  },
  { key: 'side', header: '구분', align: 'center', cell: (e) => <SideBadge side={e.side} /> },
  { key: 'origin', header: '출처', align: 'center', cell: (e) => <OriginBadge order={e} /> },
  { key: 'strategy', header: '전략명', cell: (e) => (e.source === 'STRATEGY' ? (e.strategyName ?? '-') : '-') },
  { key: 'qty', header: '수량', align: 'right', cell: (e) => formatQty(e.qty), sort: (a, b) => a.qty - b.qty },
  { key: 'price', header: '체결가', align: 'right', cell: (e) => formatKRW(e.price) },
  { key: 'amount', header: '체결금액', align: 'right', cell: (e) => formatKRW(e.amount), sort: (a, b) => a.amount - b.amount },
  { key: 'fee', header: '수수료', align: 'right', cell: (e) => formatKRW(e.fee), sort: (a, b) => a.fee - b.fee },
  { key: 'tax', header: '거래세', align: 'right', cell: (e) => formatKRW(e.tax), sort: (a, b) => a.tax - b.tax },
  { key: 'net', header: '정산금액', align: 'right', cell: (e) => <ToneText value={e.netAmount}>{formatSignedKRW(e.netAmount)}</ToneText>, sort: (a, b) => a.netAmount - b.netAmount },
  { key: 'order', header: '주문번호', cell: (e) => <span className="text-primary underline-offset-2 hover:underline">{e.orderId}</span> },
  { key: 'acct', header: '계좌', cell: (e) => accountName(e.accountId) },
]

export const symbolColumns: Column<SymbolPnl>[] = [
  { key: 'name', header: '종목', cell: (r) => r.name, sort: (a, b) => a.name.localeCompare(b.name) },
  { key: 'trades', header: '거래 수', align: 'right', cell: (r) => formatInt(r.tradeCount), sort: (a, b) => a.tradeCount - b.tradeCount },
  { key: 'buyQty', header: '매수수량', align: 'right', cell: (r) => formatQty(r.buyQty), sort: (a, b) => a.buyQty - b.buyQty },
  { key: 'sellQty', header: '매도수량', align: 'right', cell: (r) => formatQty(r.sellQty), sort: (a, b) => a.sellQty - b.sellQty },
  { key: 'buyAmt', header: '매수금액', align: 'right', cell: (r) => formatKRW(r.buyAmount), sort: (a, b) => a.buyAmount - b.buyAmount },
  { key: 'sellAmt', header: '매도금액', align: 'right', cell: (r) => formatKRW(r.sellAmount), sort: (a, b) => a.sellAmount - b.sellAmount },
  { key: 'costs', header: '수수료+거래세', align: 'right', cell: (r) => formatKRW(r.fees + r.taxes), sort: (a, b) => a.fees + a.taxes - (b.fees + b.taxes) },
  { key: 'realized', header: '실현 손익', align: 'right', cell: (r) => <ToneText value={r.realizedPnl}>{formatSignedKRW(r.realizedPnl)}</ToneText>, sort: (a, b) => a.realizedPnl - b.realizedPnl },
  { key: 'realizedRate', header: '실현 수익률', align: 'right', cell: (r) => <ToneText value={r.realizedRate}>{formatChangeRate(r.realizedRate)}</ToneText>, sort: (a, b) => a.realizedRate - b.realizedRate },
  { key: 'unrealized', header: '미실현 손익', align: 'right', cell: (r) => <ToneText value={r.unrealizedPnl}>{formatSignedKRW(r.unrealizedPnl)}</ToneText>, sort: (a, b) => a.unrealizedPnl - b.unrealizedPnl },
  { key: 'share', header: '전략 자동 비중', align: 'right', cell: (r) => formatPercent(r.strategyShare), sort: (a, b) => a.strategyShare - b.strategyShare },
]

/** 체결 이력 행 펼침: 연결 주문 + 분할 체결 + (전략 자동) 생성 signal */
export function ExecExpanded({ e }: { e: Execution }) {
  const order = ORDERS.find((o) => o.id === e.orderId)
  const siblings = EXECUTIONS.filter((x) => x.orderId === e.orderId && x.id !== e.id)
  const signal = SIGNAL_LOGS.find((s) => s.orderId === e.orderId)
  return (
    <div className="grid gap-2 text-xs">
      {order && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="font-medium">연결 주문 {order.id}</span>
          <span>유형 {typeLabel(order)}</span>
          <span>조건 {order.condition}</span>
          <span>주문수량 {formatQty(order.qty)}</span>
          <span>지정가 {order.limitPrice === null ? '-' : formatKRW(order.limitPrice)}</span>
          <StatusBadge status={order.status} />
          <span className="text-muted-foreground">주문시각 {formatDateTime(order.createdAt)}</span>
        </div>
      )}
      <div className="text-muted-foreground">{siblings.length === 0 ? '분할 체결 없음' : `분할 체결 ${siblings.length}건: ${siblings.map((s) => `${formatDateTime(s.executedAt)} ${formatQty(s.qty)} @${formatInt(s.price)}`).join(' / ')}`}</div>
      {e.source === 'STRATEGY' && (
        <div className="font-medium">
          생성 signal: {signal ? `${signal.rule} · 지연 ${formatMs(signal.latencyMs)}` : '기록 없음'}
        </div>
      )}
    </div>
  )
}

/** 주문 이력 행 펼침: 연결 체결 목록 */
export function OrderExpanded({ o }: { o: Order }) {
  const execs = EXECUTIONS.filter((e) => e.orderId === o.id)
  if (execs.length === 0) return <span className="text-xs text-muted-foreground">체결 없음</span>
  return (
    <ul className="grid gap-1 text-xs">
      {execs.map((e) => (
        <li key={e.id} className="flex gap-4 tabular-nums">
          <span>{e.id}</span>
          <span className="text-muted-foreground">{formatDateTime(e.executedAt)}</span>
          <span>{formatQty(e.qty)}</span>
          <span>{formatKRW(e.price)}</span>
        </li>
      ))}
    </ul>
  )
}
