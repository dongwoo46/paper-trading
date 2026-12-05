import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceDot, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { useApp } from '@/lib/app-context'
import { BACKTEST } from '@/shared/data'
import { formatChangeRate, formatKRW, formatKRWCompact, formatPercent, formatRatio, formatSignedKRW } from '@/shared/format'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { KpiCard, Region, ToneText } from '@/components/kit'
import { FactorTable, Heatmap, ParamTable, RiskMetrics, TradeList, TradeStats } from './analysis/ReportParts'

const RANGES = [
  { value: '126', label: '6개월' },
  { value: '252', label: '1년' },
  { value: 'all', label: '전체' },
]
const curveConfig = {
  strategy: { label: '전략', color: 'var(--chart-1)' },
  benchmark: { label: '벤치마크(KOSPI)', color: 'var(--chart-3)' },
} satisfies ChartConfig
const ddConfig = { drawdown: { label: '드로다운(%)', color: 'var(--down)' } } satisfies ChartConfig

function Summary() {
  const { regionState } = useApp()
  const [exporting, setExporting] = useState(false)
  const s = BACKTEST.summary
  const facts: [string, string][] = [
    ['유니버스', s.universe],
    ['기간', `${s.period.from} ~ ${s.period.to}`],
    ['초기자본', formatKRW(s.initialCapital)],
    ['최종자본', formatKRW(s.finalCapital)],
    ['벤치마크', s.benchmark],
    ['리밸런싱', s.rebalance],
    ['비용 모델', s.feeModel],
  ]
  return (
    <Region
      title={s.name}
      hint="백테스트 리포트"
      loadingKind="rows"
      actions={
        <Button
          size="sm"
          variant="outline"
          disabled={exporting || regionState === 'loading'}
          onClick={() => {
            setExporting(true)
            window.setTimeout(() => {
              setExporting(false)
              toast.success('리포트를 내보냈습니다')
            }, 1200)
          }}
        >
          {exporting ? '내보내는 중...' : '리포트 내보내기'}
        </Button>
      }
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k} className="grid gap-0.5">
            <dt className="text-[11px] text-muted-foreground">{k}</dt>
            <dd className="text-xs font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] text-muted-foreground">백테스트 결과이며 승인 전 전략은 주문 불가</p>
    </Region>
  )
}

function CurvePanels() {
  const [range, setRange] = useState('all')
  const curve = useMemo(() => (range === 'all' ? BACKTEST.curve : BACKTEST.curve.slice(-Number(range))), [range])
  const start = curve[0].date
  const drawdown = useMemo(() => BACKTEST.drawdown.filter((d) => d.date >= start), [start])
  const worst = drawdown.reduce((a, b) => (b.drawdown < a.drawdown ? b : a), drawdown[0])
  const mdd = BACKTEST.riskMetrics.mdd

  return (
    <div className="grid gap-3">
      <Region
        title="누적수익 vs 벤치마크"
        hint="평가금액"
        loadingKind="block"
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
        <ChartContainer config={curveConfig} className="h-64 w-full">
          <LineChart data={curve} syncId="bt">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={48} tickFormatter={(d: string) => d.slice(2, 7)} />
            <YAxis width={56} tickLine={false} axisLine={false} domain={['auto', 'auto']} tickFormatter={(v: number) => formatKRWCompact(v)} />
            <ChartTooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as { strategy: number; benchmark: number }
                return (
                  <div className="grid gap-1 rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                    <span className="font-medium">{label}</span>
                    <span>전략 {formatKRW(p.strategy)}</span>
                    <span>벤치마크 {formatKRW(p.benchmark)}</span>
                    <ToneText value={p.strategy - p.benchmark}>차이 {formatSignedKRW(p.strategy - p.benchmark)}</ToneText>
                  </div>
                )
              }}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Line dataKey="strategy" type="monotone" stroke="var(--color-strategy)" strokeWidth={1.75} dot={false} />
            <Line dataKey="benchmark" type="monotone" stroke="var(--color-benchmark)" strokeWidth={1.5} dot={false} />
          </LineChart>
        </ChartContainer>
      </Region>
      <Region title="드로다운" hint={`MDD ${formatPercent(mdd)}`} loadingKind="block">
        <ChartContainer config={ddConfig} className="h-40 w-full">
          <AreaChart data={drawdown} syncId="bt">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={48} tickFormatter={(d: string) => d.slice(2, 7)} />
            <YAxis width={56} tickLine={false} axisLine={false} domain={['dataMin', 0]} tickFormatter={(v: number) => `${v}%`} />
            <ChartTooltip
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                    {label} · {formatChangeRate(payload[0].value as number)}
                  </div>
                ) : null
              }
            />
            <Area dataKey="drawdown" type="monotone" stroke="var(--color-drawdown)" fill="var(--color-drawdown)" fillOpacity={0.2} strokeWidth={1.25} dot={false} />
            <ReferenceDot x={worst.date} y={worst.drawdown} r={4} fill="var(--color-drawdown)" stroke="var(--background)" label={{ value: `MDD ${worst.drawdown.toFixed(2)}%`, position: 'bottom', fontSize: 11, fill: 'var(--muted-foreground)' }} />
          </AreaChart>
        </ChartContainer>
      </Region>
    </div>
  )
}

export function BacktestScreen() {
  const { regionState, setRegionState } = useApp()
  const r = BACKTEST.returns

  if (regionState === 'empty') {
    return (
      <div className="flex min-h-96 flex-col items-center justify-center gap-3 rounded-xl border bg-card text-muted-foreground">
        <p>실행된 백테스트가 없습니다</p>
        <Button onClick={() => setRegionState('ready')}>백테스트 실행</Button>
      </div>
    )
  }

  return (
    <Tabs defaultValue="perf" className="gap-3">
      <TabsList>
        <TabsTrigger value="perf">성과</TabsTrigger>
        <TabsTrigger value="risk">위험·통계</TabsTrigger>
        <TabsTrigger value="factor">팩터·설정</TabsTrigger>
      </TabsList>

      <TabsContent value="perf" keepMounted className="grid gap-3 data-[hidden]:hidden">
        <Summary />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <KpiCard label="총수익률" value={formatChangeRate(r.total)} valueTone={r.total} />
          <KpiCard label="CAGR" value={formatChangeRate(r.cagr)} valueTone={r.cagr} />
          <KpiCard label="벤치마크 수익률" value={formatChangeRate(r.benchmarkTotal)} valueTone={r.benchmarkTotal} />
          <KpiCard label="초과수익" value={formatChangeRate(r.excess)} valueTone={r.excess} />
          <KpiCard label="알파 (연, %)" value={formatChangeRate(r.alpha)} valueTone={r.alpha} />
          <KpiCard label="베타" value={formatRatio(r.beta)} />
        </div>
        <CurvePanels />
        <Heatmap rows={BACKTEST.heatmap} />
      </TabsContent>

      <TabsContent value="risk" keepMounted className="grid gap-3 data-[hidden]:hidden">
        <TradeStats />
        <RiskMetrics />
        <TradeList />
      </TabsContent>

      <TabsContent value="factor" keepMounted className="grid gap-3 data-[hidden]:hidden">
        <FactorTable />
        <ParamTable />
      </TabsContent>
    </Tabs>
  )
}
