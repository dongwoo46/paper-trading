import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/lib/app-context'
import { EXECUTIONS, FIXED_NOW, getSymbolPnl, ORDERS, STRATEGIES, type Execution, type Order, type OrderStatus, type Side } from '@/shared/data'
import { formatKRW, formatPercent, formatSignedKRW } from '@/shared/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DataTable, KpiCard, Region } from '@/components/kit'
import { StockCombobox } from '@/components/stock-combobox'
import { ExecExpanded, execColumns, OrderExpanded, orderColumns, symbolColumns } from './history/columns'

const TODAY = FIXED_NOW.slice(0, 10)
const shiftDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
const PRESETS = [
  { label: '오늘', days: 0 },
  { label: '1주', days: 7 },
  { label: '1개월', days: 30 },
  { label: '3개월', days: 92 },
]
const SIDES = [
  { value: 'ALL', label: '전체' },
  { value: 'BUY', label: '매수' },
  { value: 'SELL', label: '매도' },
]
const ORIGINS = [
  { value: 'ALL', label: '전체' },
  { value: 'MANUAL', label: '수동' },
  { value: 'STRATEGY', label: '전략 자동' },
]
const SCOPE_ITEMS = [
  { value: 'SELECTED', label: '선택 계좌' },
  { value: 'ALL', label: '전체 계좌' },
]
const STATUS_ITEMS = [
  { value: 'ALL', label: '상태: 전체' },
  ...(['PENDING', 'PARTIAL', 'FILLED', 'CANCELLED', 'REJECTED'] as OrderStatus[]).map((s) => ({ value: s, label: s })),
]
const strategyItems = [{ value: 'ALL', label: '전략: 전체' }, ...STRATEGIES.map((s) => ({ value: s.id, label: s.name }))]

interface Filters {
  from: string
  to: string
  scope: 'SELECTED' | 'ALL'
  side: 'ALL' | Side
  origin: 'ALL' | 'MANUAL' | 'STRATEGY'
  code: string
  status: 'ALL' | OrderStatus
  strategyId: string
}
const INITIAL: Filters = { from: shiftDays(TODAY, 92), to: TODAY, scope: 'SELECTED', side: 'ALL', origin: 'ALL', code: '', status: 'ALL', strategyId: 'ALL' }
type Tab = 'orders' | 'execs' | 'symbols'

function SelectBox({ items, value, onChange, width }: { items: { value: string; label: string }[]; value: string; onChange: (v: string) => void; width: string }) {
  return (
    <Select items={items} value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger size="sm" className={width}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((i) => (
          <SelectItem key={i.value} value={i.value}>
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function HistoryScreen() {
  const { accountId, regionState } = useApp()
  const [tab, setTab] = useState<Tab>('execs')
  const [draft, setDraft] = useState<Filters>(INITIAL)
  const [applied, setApplied] = useState<Filters>(INITIAL)
  const [exporting, setExporting] = useState(false)

  const f = applied
  const inScope = (id: string) => f.scope === 'ALL' || id === accountId
  const inRange = (iso: string) => iso.slice(0, 10) >= f.from && iso.slice(0, 10) <= f.to
  const sourceOf = (x: { source?: string }) => x.source ?? 'MANUAL'
  const common = (x: { accountId: string; side: Side; code: string; source?: string }) => inScope(x.accountId) && (f.side === 'ALL' || x.side === f.side) && (f.origin === 'ALL' || sourceOf(x) === f.origin) && (f.code === '' || x.code === f.code)

  const orders = useMemo(
    () => ORDERS.filter((o) => common(o) && inRange(o.createdAt) && (f.status === 'ALL' || o.status === f.status) && (f.strategyId === 'ALL' || o.strategyId === f.strategyId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applied, accountId],
  )
  const execs = useMemo(
    () => EXECUTIONS.filter((e) => common(e) && inRange(e.executedAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applied, accountId],
  )
  const symbols = useMemo(() => getSymbolPnl(f.scope === 'ALL' ? undefined : accountId).filter((r) => f.code === '' || r.code === f.code), [f.scope, f.code, accountId])

  const sum = (g: (e: Execution) => number) => execs.reduce((a, e) => a + g(e), 0)
  const buy = sum((e) => (e.side === 'BUY' ? e.amount : 0))
  const sell = sum((e) => (e.side === 'SELL' ? e.amount : 0))
  const autoShare = buy + sell === 0 ? 0 : (sum((e) => (e.source === 'STRATEGY' ? e.amount : 0)) / (buy + sell)) * 100
  const net = sum((e) => e.netAmount)
  const count = tab === 'orders' ? orders.length : tab === 'execs' ? execs.length : symbols.length
  const emptyState = regionState === 'ready' && count === 0 ? 'empty' : undefined
  const reset = () => {
    setDraft(INITIAL)
    setApplied(INITIAL)
  }
  const sumOrders = (g: (o: Order) => number) => orders.reduce((a, o) => a + g(o), 0)

  return (
    <div className="grid gap-3">
      <Region title="조회 조건">
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="h-from">기간</Label>
            <div className="flex items-center gap-1.5">
              <Input id="h-from" type="date" className="w-36" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
              <span className="text-muted-foreground">~</span>
              <Input type="date" aria-label="종료일" className="w-36" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </div>
          </div>
          <div className="flex gap-1">
            {PRESETS.map((p) => (
              <Button key={p.label} size="sm" variant="outline" onClick={() => setDraft({ ...draft, from: shiftDays(TODAY, p.days), to: TODAY })}>
                {p.label}
              </Button>
            ))}
          </div>
          <div className="grid gap-1.5">
            <Label>계좌</Label>
            <SelectBox items={SCOPE_ITEMS} value={draft.scope} onChange={(v) => setDraft({ ...draft, scope: v as Filters['scope'] })} width="w-32" />
          </div>
          <div className="grid gap-1.5">
            <Label>구분</Label>
            <ToggleGroup variant="outline" size="sm" spacing={0} value={[draft.side]} onValueChange={(v) => v.length && setDraft({ ...draft, side: v[0] as Filters['side'] })}>
              {SIDES.map((s) => (
                <ToggleGroupItem key={s.value} value={s.value}>
                  {s.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="grid gap-1.5">
            <Label>출처</Label>
            <ToggleGroup variant="outline" size="sm" spacing={0} value={[draft.origin]} onValueChange={(v) => v.length && setDraft({ ...draft, origin: v[0] as Filters['origin'] })}>
              {ORIGINS.map((s) => (
                <ToggleGroupItem key={s.value} value={s.value}>
                  {s.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="grid gap-1.5">
            <Label>종목</Label>
            <StockCombobox value={draft.code} onChange={(code) => setDraft({ ...draft, code })} allLabel="전체 종목" className="w-44" />
          </div>
          {tab === 'orders' && (
            <>
              <div className="grid gap-1.5">
                <Label>상태</Label>
                <SelectBox items={STATUS_ITEMS} value={draft.status} onChange={(v) => setDraft({ ...draft, status: v as Filters['status'] })} width="w-36" />
              </div>
              {draft.origin === 'STRATEGY' && (
                <div className="grid gap-1.5">
                  <Label>전략</Label>
                  <SelectBox items={strategyItems} value={draft.strategyId} onChange={(v) => setDraft({ ...draft, strategyId: v })} width="w-56" />
                </div>
              )}
            </>
          )}
          <div className="ml-auto flex gap-1.5">
            <Button size="sm" onClick={() => setApplied(draft)}>
              조회
            </Button>
            <Button size="sm" variant="outline" onClick={reset}>
              초기화
            </Button>
          </div>
        </div>
      </Region>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="체결 건수" value={`${execs.length.toLocaleString()}건`} />
        <KpiCard label="총 매수금액" value={formatKRW(buy)} />
        <KpiCard label="총 매도금액" value={formatKRW(sell)} />
        <KpiCard label="수수료+거래세" value={formatKRW(sum((e) => e.fee + e.tax))} />
        <KpiCard label="순현금흐름" value={formatSignedKRW(net)} valueTone={net} />
        <KpiCard label="전략 자동 비중" value={formatPercent(autoShare)} sub="체결금액 기준" />
      </div>

      <Region
        title="거래 내역"
        hint={`${count.toLocaleString()}건`}
        stateOverride={emptyState}
        emptyText={tab === 'symbols' ? '집계할 체결이 없습니다' : '조건에 맞는 내역이 없습니다'}
        emptyAction={
          <Button size="sm" variant="outline" onClick={reset}>
            필터 초기화
          </Button>
        }
        loadingKind="rows"
        actions={
          <>
            <span className="text-xs text-muted-foreground">{count.toLocaleString()}건 내보내기</span>
            <Button
              size="sm"
              variant="outline"
              disabled={exporting || count === 0}
              onClick={() => {
                setExporting(true)
                window.setTimeout(() => {
                  setExporting(false)
                  toast.success(`${count}건 CSV 내보내기를 완료했습니다`)
                }, 1200)
              }}
            >
              <Download />
              {exporting ? '내보내는 중...' : 'CSV 내려받기'}
            </Button>
          </>
        }
      >
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-3">
          <TabsList>
            <TabsTrigger value="orders">주문 이력</TabsTrigger>
            <TabsTrigger value="execs">체결 이력</TabsTrigger>
            <TabsTrigger value="symbols">종목별 손익</TabsTrigger>
          </TabsList>
          <TabsContent value="orders">
            <DataTable
              columns={orderColumns}
              rows={orders}
              rowKey={(o) => o.id}
              pageSize={20}
              defaultSort={{ key: 'at', dir: 'desc' }}
              renderExpanded={(o) => <OrderExpanded o={o} />}
              footer={
                <tr>
                  <td colSpan={8}>합계 (주문 {orders.length.toLocaleString()}건)</td>
                  <td className="text-right tabular-nums">{sumOrders((o) => o.qty).toLocaleString()}</td>
                  <td className="text-right tabular-nums">{sumOrders((o) => o.filledQty).toLocaleString()}</td>
                  <td colSpan={2} />
                  <td className="text-right tabular-nums">{formatKRW(sumOrders((o) => o.fee))}</td>
                  <td colSpan={2} />
                </tr>
              }
            />
          </TabsContent>
          <TabsContent value="execs">
            <DataTable
              columns={execColumns}
              rows={execs}
              rowKey={(e) => e.id}
              pageSize={20}
              defaultSort={{ key: 'at', dir: 'desc' }}
              renderExpanded={(e) => <ExecExpanded e={e} />}
              footer={
                <tr>
                  <td colSpan={3}>합계 (전체 {execs.length.toLocaleString()}건)</td>
                  <td colSpan={5} />
                  <td className="text-right tabular-nums">{formatKRW(sum((e) => e.amount))}</td>
                  <td className="text-right tabular-nums">{formatKRW(sum((e) => e.fee))}</td>
                  <td className="text-right tabular-nums">{formatKRW(sum((e) => e.tax))}</td>
                  <td className="text-right tabular-nums">{formatSignedKRW(net)}</td>
                  <td colSpan={2} />
                </tr>
              }
            />
          </TabsContent>
          <TabsContent value="symbols">
            <DataTable
              columns={symbolColumns}
              rows={symbols}
              rowKey={(r) => r.code}
              defaultSort={{ key: 'realized', dir: 'desc' }}
              footer={
                <tr>
                  <td colSpan={7}>합계</td>
                  <td className="text-right tabular-nums">{formatSignedKRW(symbols.reduce((a, r) => a + r.realizedPnl, 0))}</td>
                  <td />
                  <td className="text-right tabular-nums">{formatSignedKRW(symbols.reduce((a, r) => a + r.unrealizedPnl, 0))}</td>
                  <td />
                </tr>
              }
            />
          </TabsContent>
        </Tabs>
      </Region>
    </div>
  )
}
