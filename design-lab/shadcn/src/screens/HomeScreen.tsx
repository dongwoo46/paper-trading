import { useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts'
import { useApp } from '@/lib/app-context'
import { getEquitySeries, getHomeSummary, INDEX_SCALE, MARKET_INDICES, NOTIFICATIONS, type Order } from '@/shared/data'
import { formatChangeRate, formatKRW, formatKRWCompact, formatMs, formatPercent, formatQty, formatSignedInt, formatSignedKRW, formatTime, formatDateTime } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ConnBadge, DataTable, formatIndexValue, KpiCard, OriginBadge, Region, SideBadge, StatusBadge, ToneText, type Column } from '@/components/kit'

const RANGES = [
  { value: '5', label: '1주' },
  { value: '22', label: '1개월' },
  { value: '90', label: '3개월' },
]
const chartConfig = {
  equity: { label: '평가금액', color: 'var(--chart-1)' },
  kospi: { label: 'KOSPI 누적수익률', color: 'var(--chart-3)' },
} satisfies ChartConfig

const LEVEL = { INFO: 'outline', WARN: 'secondary', ERROR: 'destructive' } as const

const autoColumns: Column<Order>[] = [
  { key: 'at', header: '시각', cell: (o) => formatDateTime(o.createdAt) },
  { key: 'strategy', header: '전략명', cell: (o) => o.strategyName ?? '-' },
  { key: 'name', header: '종목', cell: (o) => o.name },
  { key: 'side', header: '구분', align: 'center', cell: (o) => <SideBadge side={o.side} /> },
  { key: 'qty', header: '수량', align: 'right', cell: (o) => formatQty(o.qty) },
  { key: 'status', header: '상태', align: 'center', cell: (o) => <StatusBadge status={o.status} /> },
  { key: 'origin', header: '출처', align: 'center', cell: (o) => <OriginBadge order={o} /> },
]

export function HomeScreen() {
  const { accountId, nav, setNotifOpen } = useApp()
  const [range, setRange] = useState('90')
  const summary = useMemo(() => getHomeSummary(), [])
  const series = useMemo(() => getEquitySeries(accountId).slice(-Number(range)), [accountId, range])
  const base = series[0]?.kospiCumReturn ?? 0
  const chartData = series.map((p) => ({ date: p.date, equity: p.equity, kospi: Math.round((p.kospiCumReturn - base) * 100) / 100 }))
  const e = summary.engine
  const engineItems: { label: string; value: number; filter: string }[] = [
    { label: '실행 중', value: e.running, filter: 'RUNNING' },
    { label: '일시정지', value: e.paused, filter: 'PAUSED' },
    { label: '중지', value: e.stopped, filter: 'STOPPED' },
    { label: '미배포', value: e.notDeployed, filter: 'NOT_DEPLOYED' },
  ]

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {MARKET_INDICES.map((m) => (
          <div key={m.name} className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
            <div className="grid">
              <span className="text-xs text-muted-foreground">{m.name}</span>
              <span className="text-base font-semibold tabular-nums">{formatIndexValue(m.value, INDEX_SCALE)}</span>
            </div>
            <div className="grid text-right text-xs">
              <ToneText value={m.change}>{formatSignedInt(m.change / INDEX_SCALE)}</ToneText>
              <ToneText value={m.changeRate}>{formatChangeRate(m.changeRate)}</ToneText>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="총자산" value={formatKRW(summary.totalEquity)} sub={`현금 ${formatKRWCompact(summary.cash)}`} onClick={() => nav('portfolio')} />
        <KpiCard label="오늘 손익" value={formatSignedKRW(summary.dayPnl)} valueTone={summary.dayPnl} sub={formatChangeRate(summary.dayPnlRate)} subTone={summary.dayPnl} />
        <KpiCard label="누적 손익" value={formatSignedKRW(summary.totalPnl)} valueTone={summary.totalPnl} sub={formatChangeRate(summary.totalPnlRate)} subTone={summary.totalPnl} />
        <KpiCard label="예수금" value={formatKRW(summary.cash)} sub={`현금 비중 ${formatPercent(summary.cashRatio)}`} />
        <KpiCard label="미체결 주문" value={`${summary.openOrderCount}건`} onClick={() => nav('order')} />
        <KpiCard label="오늘 체결" value={`${summary.todayExecutionCount}건`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Region title="전략 엔진 상태" hint={`전체 ${e.total}개`} emptyText="등록된 전략이 없습니다" loadingKind="rows">
          <div className="grid grid-cols-4 gap-2">
            {engineItems.map((i) => (
              <button key={i.filter} type="button" onClick={() => nav('strategy', { engine: i.filter })} className="grid gap-0.5 rounded-lg border p-2 text-center transition-colors hover:bg-muted/50">
                <span className="text-xl font-semibold tabular-nums">{i.value}</span>
                <span className="text-[11px] text-muted-foreground">{i.label}</span>
              </button>
            ))}
          </div>
        </Region>
        <Region title="승인 대기" stateOverride="ready">
          <div className="grid gap-3">
            <div className="flex items-baseline gap-4">
              <span>
                승인대기 <b className="text-lg tabular-nums">{summary.pendingApprovalCount}</b>건
              </span>
              <span>
                검증중 <b className="text-lg tabular-nums">{summary.validatingCount}</b>건
              </span>
            </div>
            <p className="text-xs text-muted-foreground">승인 전에는 주문이 생성되지 않습니다</p>
            <Button size="sm" className="justify-self-start" onClick={() => nav('research')}>
              검토하러 가기
            </Button>
          </div>
        </Region>
        <Region title="시장 데이터 수집" hint="클릭 시 수집 현황으로 이동" emptyText="수집 소스가 없습니다" loadingKind="rows">
          <ul className="grid divide-y">
            {summary.collector.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => nav('collector', { source: c.id })} className="flex w-full items-center justify-between gap-2 py-2 hover:bg-muted/50">
                  <span className="font-medium">{c.name}</span>
                  <span className="flex items-center gap-2">
                    <ConnBadge status={c.status} />
                    <span className="text-xs text-muted-foreground tabular-nums">WS {formatMs(c.wsLatencyMs)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Region>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Region
          title="자산 추이"
          hint="평가금액 · KOSPI 누적수익률"
          emptyText="자산 추이 데이터가 없습니다"
          actions={
            <ToggleGroup variant="outline" size="sm" spacing={0} value={[range]} onValueChange={(v) => v.length && setRange(v[0])}>
              {RANGES.map((r) => (
                <ToggleGroupItem key={r.value} value={r.value}>
                  {r.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          }
        >
          <ChartContainer config={chartConfig} className="h-60 w-full">
            <ComposedChart data={chartData}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={(d: string) => d.slice(5)} minTickGap={32} />
              <YAxis yAxisId="eq" width={52} tickLine={false} axisLine={false} domain={['auto', 'auto']} tickFormatter={(v: number) => formatKRWCompact(v)} />
              <YAxis yAxisId="ret" orientation="right" width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Area yAxisId="eq" dataKey="equity" type="monotone" stroke="var(--color-equity)" fill="var(--color-equity)" fillOpacity={0.08} strokeWidth={1.5} dot={false} />
              <Line yAxisId="ret" dataKey="kospi" type="monotone" stroke="var(--color-kospi)" strokeWidth={1.5} dot={false} />
            </ComposedChart>
          </ChartContainer>
        </Region>
        <Region
          title="알림"
          hint="최근 4건"
          stateOverride="ready"
          actions={
            <Button size="xs" variant="outline" onClick={() => setNotifOpen(true)}>
              전체 보기
            </Button>
          }
        >
          <ul className="grid divide-y">
            {NOTIFICATIONS.slice(0, 4).map((n) => (
              <li key={n.id} className="flex items-center gap-2 py-2 text-xs">
                <Badge variant={LEVEL[n.level]}>{n.level}</Badge>
                <span className="flex-1 truncate font-medium">{n.title}</span>
                <span className="text-muted-foreground tabular-nums">{formatTime(n.at)}</span>
              </li>
            ))}
          </ul>
        </Region>
      </div>

      <Region title="최근 자동 주문" hint="최근 5건 · 전략 자동" emptyText="전략이 만든 주문이 없습니다" loadingKind="rows">
        <DataTable columns={autoColumns} rows={summary.recentAutoOrders} rowKey={(o) => o.id} />
      </Region>
    </div>
  )
}

