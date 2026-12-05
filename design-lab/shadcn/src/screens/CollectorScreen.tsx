import { useMemo, useState } from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts'
import { ArrowRight, RefreshCw, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { COLLECTOR_STATUS, type CollectorError, type CollectorSource, type ConnStatus } from '@/shared/data'
import { formatMs, formatTime } from '@/shared/format'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ConnBadge, ConnDot, DataTable, MiniBar, Region, type Column } from '@/components/kit'
import { BufferPanel, PostgresPanel, RedisPanel } from './collector/Stores'

const C = COLLECTOR_STATUS
const config = {
  upbitMs: { label: 'Upbit 지연(ms)', color: 'var(--chart-1)' },
  kisMs: { label: '한국투자증권 지연(ms)', color: 'var(--chart-3)' },
  eventsPerSec: { label: '초당 이벤트 수', color: 'var(--chart-2)' },
} satisfies ChartConfig

const levelOrder = { ERROR: 2, WARN: 1 }
const SOURCE_ITEMS = [{ value: 'ALL', label: '출처: 전체' }, ...['UPBIT', 'KIS', 'REDIS', 'POSTGRES', 'BUFFER'].map((s) => ({ value: s, label: s }))]
const LEVEL_ITEMS = [
  { value: 'ALL', label: '수준: 전체' },
  { value: 'WARN', label: 'WARN' },
  { value: 'ERROR', label: 'ERROR' },
]
const RESOLVED_ITEMS = [
  { value: 'ALL', label: '해결 여부: 전체' },
  { value: 'YES', label: '해결' },
  { value: 'NO', label: '진행 중' },
]

function Filter({ items, value, onChange, width }: { items: { value: string; label: string }[]; value: string; onChange: (v: string) => void; width: string }) {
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

function Flow() {
  const overall = (s: ConnStatus[]): ConnStatus => (s.includes('DISCONNECTED') ? 'DISCONNECTED' : s.includes('DEGRADED') ? 'DEGRADED' : 'CONNECTED')
  const steps: { label: string; status: ConnStatus }[] = [
    { label: '외부 API (WebSocket/REST)', status: overall(C.sources.map((s) => s.status)) },
    { label: '이벤트 버퍼', status: C.buffer.dropped24h > 0 ? 'DEGRADED' : 'CONNECTED' },
    { label: 'Redis (최신가)', status: C.redis.status },
    { label: 'PostgreSQL (히스토리 batch)', status: C.postgres.status },
  ]
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2">
          {i > 0 && <ArrowRight className="size-3.5 text-muted-foreground" />}
          <span className="flex items-center gap-1.5 rounded-md border px-2 py-1">
            <ConnDot status={s.status} />
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  )
}

function SourceCard({ s, active, onClick }: { s: CollectorSource; active: boolean; onClick: () => void }) {
  return (
    <div className={cn('grid gap-2 rounded-lg border p-3 text-xs', active && 'border-primary ring-1 ring-primary')}>
      {s.status === 'DISCONNECTED' && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription className="flex items-center justify-between gap-2">
            연결이 끊겼습니다.
            <Button size="xs" variant="outline" onClick={() => toast.info('재연결 시도는 자리만 둡니다')}>
              재연결 시도
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <button type="button" onClick={onClick} className="grid gap-2 text-left">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">{s.name}</span>
          <ConnBadge status={s.status} />
        </div>
        <dl className="grid grid-cols-3 gap-2">
          <div>
            <dt className="text-muted-foreground">연결 시작</dt>
            <dd className="tabular-nums">{formatTime(s.connectedSince)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">24시간 재연결</dt>
            <dd className="tabular-nums">{s.reconnects24h}회</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">구독 종목</dt>
            <dd className="tabular-nums">{s.subscribedSymbols}개</dd>
          </div>
        </dl>
        <div className="grid gap-1">
          <div className="flex justify-between text-muted-foreground">
            <span>WebSocket 슬롯</span>
            <span className="tabular-nums">
              {s.wsSlotsUsed}/{s.wsSlotsMax}
            </span>
          </div>
          <MiniBar percent={(s.wsSlotsUsed / s.wsSlotsMax) * 100} />
        </div>
      </button>
      <ul className="grid divide-y rounded-md border">
        {s.channels.map((ch) => (
          <li key={ch.channel} className="flex items-center justify-between gap-2 px-2 py-1.5">
            <span className="w-10 font-medium">{ch.channel}</span>
            <ConnBadge status={ch.status} />
            <span className="tabular-nums">{formatMs(ch.latencyMs)}</span>
            <span className="text-muted-foreground tabular-nums">{formatTime(ch.lastMessageAt)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function CollectorScreen() {
  const { params, refresh, refreshing } = useApp()
  const [source, setSource] = useState<string | null>(params.source ?? null)
  const [errSource, setErrSource] = useState('ALL')
  const [level, setLevel] = useState('ALL')
  const [resolved, setResolved] = useState('ALL')

  const stats = (key: 'upbitMs' | 'kisMs') => {
    const v = C.latency.map((p) => p[key])
    return { now: v[v.length - 1], avg: v.reduce((a, b) => a + b, 0) / v.length, max: Math.max(...v) }
  }
  const effSource = source ?? errSource
  const errors = useMemo(
    () => C.errors.filter((e) => (effSource === 'ALL' || e.source === effSource) && (level === 'ALL' || e.level === level) && (resolved === 'ALL' || (resolved === 'YES') === e.resolved)),
    [effSource, level, resolved],
  )
  const latencyData = C.latency.map((p) => ({ ...p, time: formatTime(p.time).slice(0, 5) }))
  const showUpbit = source === null || source === 'UPBIT'
  const showKis = source === null || source === 'KIS'

  const errorColumns: Column<CollectorError>[] = [
    { key: 'at', header: '시각', cell: (e) => formatTime(e.at), sort: (a, b) => (a.at < b.at ? -1 : 1) },
    { key: 'source', header: '출처', align: 'center', cell: (e) => <Badge variant="outline">{e.source}</Badge> },
    { key: 'level', header: '수준', align: 'center', cell: (e) => <Badge variant={e.level === 'ERROR' ? 'destructive' : 'secondary'}>{e.level}</Badge>, sort: (a, b) => levelOrder[a.level] - levelOrder[b.level] },
    { key: 'code', header: '코드', cell: (e) => <code className="text-[11px]">{e.code}</code> },
    { key: 'message', header: '메시지', cell: (e) => <span className="block max-w-96 truncate">{e.message}</span> },
    { key: 'resolved', header: '해결 여부', align: 'center', cell: (e) => (e.resolved ? '해결' : '진행 중') },
  ]

  return (
    <div className="grid gap-3">
      <Region
        title="수집 흐름"
        hint={`기준 시각 ${formatTime(C.asOf)} · 10초 자동 갱신`}
        stateOverride="ready"
        actions={
          <Button size="sm" variant="outline" disabled={refreshing} onClick={refresh}>
            <RefreshCw className={cn(refreshing && 'animate-spin')} />
            {refreshing ? '갱신 중...' : '새로고침'}
          </Button>
        }
      >
        <Flow />
      </Region>

      <Region title="소스 연결" hint={source ? `필터: ${source} (다시 클릭하면 해제)` : '카드 클릭 시 지연 차트·오류 로그 필터'} emptyText="수집 소스가 없습니다" loadingKind="rows">
        <div className="grid gap-3 lg:grid-cols-2">
          {C.sources.map((s) => (
            <SourceCard key={s.id} s={s} active={source === s.id} onClick={() => setSource(source === s.id ? null : s.id)} />
          ))}
        </div>
      </Region>

      <Region title="WebSocket 지연" hint="최근 60분" emptyText="지연 데이터가 없습니다" loadingKind="block">
        <div className="grid gap-3">
          <div className="grid gap-2 md:grid-cols-2">
            {(
              [
                ['Upbit', 'upbitMs'],
                ['한국투자증권', 'kisMs'],
              ] as const
            ).map(([label, key]) => {
              const st = stats(key)
              return (
                <div key={key} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                  <span className="font-medium">{label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    현재 <b className="text-foreground">{formatMs(st.now)}</b> · 60분 평균 {formatMs(st.avg)} · 최대 {formatMs(st.max)}
                  </span>
                </div>
              )
            })}
          </div>
          <ChartContainer config={config} className="h-60 w-full">
            <ComposedChart data={latencyData}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="time" tickLine={false} axisLine={false} minTickGap={32} />
              <YAxis yAxisId="ms" width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}`} />
              <YAxis yAxisId="ev" orientation="right" width={40} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar yAxisId="ev" dataKey="eventsPerSec" fill="var(--color-eventsPerSec)" fillOpacity={0.35} />
              {showUpbit && <Line yAxisId="ms" dataKey="upbitMs" type="monotone" stroke="var(--color-upbitMs)" strokeWidth={1.75} dot={false} />}
              {showKis && <Line yAxisId="ms" dataKey="kisMs" type="monotone" stroke="var(--color-kisMs)" strokeWidth={1.75} dot={false} />}
            </ComposedChart>
          </ChartContainer>
        </div>
      </Region>

      <div className="grid gap-3 xl:grid-cols-2">
        <RedisPanel />
        <div className="grid content-start gap-3">
          <BufferPanel />
        </div>
      </div>
      <PostgresPanel />

      <Region
        title="오류 로그"
        hint={`${errors.length}건`}
        emptyText="기록된 오류가 없습니다"
        loadingKind="rows"
        actions={
          <>
            <Filter items={SOURCE_ITEMS} value={effSource} onChange={(v) => { setSource(null); setErrSource(v) }} width="w-36" />
            <Filter items={LEVEL_ITEMS} value={level} onChange={setLevel} width="w-32" />
            <Filter items={RESOLVED_ITEMS} value={resolved} onChange={setResolved} width="w-40" />
          </>
        }
      >
        {errors.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">기록된 오류가 없습니다</p>
        ) : (
          <DataTable columns={errorColumns} rows={errors} rowKey={(e) => e.id} defaultSort={{ key: 'at', dir: 'desc' }} renderExpanded={(e) => <p className="whitespace-pre-wrap text-xs">{e.message}</p>} />
        )}
      </Region>
    </div>
  )
}
