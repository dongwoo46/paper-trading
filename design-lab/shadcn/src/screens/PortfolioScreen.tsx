import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { getEquitySeries, getPortfolioAnalysis, POSITIONS, type Contribution, type PeriodReturn } from '@/shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatRatio, formatSignedKRW } from '@/shared/format'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DataTable, KpiCard, MiniBar, Region, ToneText, toneBg, type Column } from '@/components/kit'
import { tone } from '@/shared/format'

const RANGES = [
  { value: '22', label: '1개월' },
  { value: '90', label: '3개월' },
]
const lineConfig = {
  portfolio: { label: '포트폴리오', color: 'var(--chart-1)' },
  kospi: { label: 'KOSPI', color: 'var(--chart-3)' },
} satisfies ChartConfig
const sectorConfig = { weight: { label: '비중(%)', color: 'var(--chart-1)' } } satisfies ChartConfig

const RISK_HELP = {
  beta: '시장(KOSPI) 대비 민감도',
  var: '95% 신뢰수준 1일 예상 최대손실',
  top1: '최대 보유 종목의 총자산 대비 비중',
  top3: '상위 3종목의 총자산 대비 비중',
  vol: '일간 수익률 변동성의 연환산 값',
  mdd: '고점 대비 최대 하락폭',
}

export function PortfolioScreen() {
  const { accountId, nav } = useApp()
  const [range, setRange] = useState('90')
  const [sector, setSector] = useState<string | null>(null)
  const { regionState } = useApp()

  const a = useMemo(() => getPortfolioAnalysis(accountId), [accountId])
  const positionCount = POSITIONS.filter((p) => p.accountId === accountId).length
  const series = useMemo(() => getEquitySeries(accountId).slice(-Number(range)), [accountId, range])
  const base = series[0]
  const lineData = series.map((p) => ({
    date: p.date,
    portfolio: Math.round((p.cumReturn - base.cumReturn) * 100) / 100,
    kospi: Math.round((p.kospiCumReturn - base.kospiCumReturn) * 100) / 100,
  }))
  const benchmarkMissing = regionState === 'error'

  const sectors = [...a.sectors].sort((x, y) => y.weight - x.weight)
  const sectorOf = (code: string) => POSITIONS.find((p) => p.accountId === accountId && p.code === code)?.sector
  const contributions = a.contributions.filter((c) => sector === null || sectorOf(c.code) === sector)
  const maxShare = Math.max(1, ...a.contributions.map((c) => Math.abs(c.share)))

  const contribColumns: Column<Contribution>[] = [
    { key: 'name', header: '종목', cell: (c) => c.name, sort: (x, y) => x.name.localeCompare(y.name) },
    { key: 'pnl', header: '손익', align: 'right', cell: (c) => <ToneText value={c.pnl}>{formatSignedKRW(c.pnl)}</ToneText>, sort: (x, y) => x.pnl - y.pnl },
    { key: 'rate', header: '수익률', align: 'right', cell: (c) => <ToneText value={c.pnlRate}>{formatChangeRate(c.pnlRate)}</ToneText>, sort: (x, y) => x.pnlRate - y.pnlRate },
    {
      key: 'share',
      header: '기여 비중',
      align: 'right',
      cell: (c) => (
        <span className="flex items-center justify-end gap-2">
          <MiniBar className="w-16" percent={(Math.abs(c.share) / maxShare) * 100} barClass={toneBg[tone(c.pnl)]} />
          <span className="w-12">{formatPercent(c.share)}</span>
        </span>
      ),
      sort: (x, y) => x.share - y.share,
    },
  ]

  const periodRows: (PeriodReturn & { excess: number })[] = a.periodReturns.map((r) => ({ ...r, excess: Math.round((r.portfolio - r.kospi) * 100) / 100 }))

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="총자산" value={formatKRW(a.totalEquity)} />
        <KpiCard label="투자금액" value={formatKRW(a.investedValue)} />
        <KpiCard label="현금" value={formatKRW(a.cash)} />
        <KpiCard label="총 손익" value={formatSignedKRW(a.totalPnl)} valueTone={a.totalPnl} sub={formatChangeRate(a.totalPnlRate)} subTone={a.totalPnl} />
        <KpiCard label="포지션 수" value={`${positionCount}개`} />
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Region
          title="자산 추이"
          hint="누적수익률 · KOSPI 대비"
          emptyText="자산 추이 데이터가 없습니다"
          partialError="벤치마크 데이터 없음 — 포트폴리오 선만 표시합니다"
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
          <ChartContainer config={lineConfig} className="h-64 w-full">
            <LineChart data={lineData}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={(d: string) => d.slice(5)} minTickGap={32} />
              <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line dataKey="portfolio" type="monotone" stroke="var(--color-portfolio)" strokeWidth={1.75} dot={false} />
              {!benchmarkMissing && <Line dataKey="kospi" type="monotone" stroke="var(--color-kospi)" strokeWidth={1.5} dot={false} />}
            </LineChart>
          </ChartContainer>
        </Region>

        <Region title="기간 수익률" emptyText="기간 수익률 데이터가 없습니다" loadingKind="rows">
          <Table className="text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:h-8 [&_th]:px-2">
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>기간</TableHead>
                <TableHead className="text-right">포트폴리오(%)</TableHead>
                <TableHead className="text-right">KOSPI(%)</TableHead>
                <TableHead className="text-right">초과수익(%p)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {periodRows.map((r) => (
                <TableRow key={r.label}>
                  <TableCell>{r.label}</TableCell>
                  <TableCell className="text-right"><ToneText value={r.portfolio}>{formatChangeRate(r.portfolio)}</ToneText></TableCell>
                  <TableCell className="text-right"><ToneText value={r.kospi}>{formatChangeRate(r.kospi)}</ToneText></TableCell>
                  <TableCell className="text-right"><ToneText value={r.excess}>{formatChangeRate(r.excess)}</ToneText></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Region>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Region title="섹터 비중" hint="항목 클릭 시 기여도 필터" emptyText="섹터 비중 데이터가 없습니다" loadingKind="block">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
            <ChartContainer config={sectorConfig} className="h-52 w-full">
              <BarChart data={sectors} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="sector" width={64} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="weight" fill="var(--color-weight)" radius={3} />
              </BarChart>
            </ChartContainer>
            <Table className="text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:h-8 [&_th]:px-2">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>섹터</TableHead>
                  <TableHead className="text-right">평가금액</TableHead>
                  <TableHead className="text-right">비중</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sectors.map((s) => {
                  const isCash = s.sector === '현금'
                  return (
                    <TableRow key={s.sector} data-state={sector === s.sector ? 'selected' : undefined} className={cn(!isCash && 'cursor-pointer')} onClick={() => !isCash && setSector(sector === s.sector ? null : s.sector)}>
                      <TableCell>{s.sector}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatKRW(s.value)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPercent(s.weight)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </Region>

        <Region title="종목 기여도" hint={sector ? `필터: ${sector}` : '행 클릭 시 차트 이동'} emptyText="조건에 맞는 종목이 없습니다" loadingKind="rows">
          <DataTable columns={contribColumns} rows={contributions} rowKey={(c) => c.code} defaultSort={{ key: 'pnl', dir: 'desc' }} onRowClick={(c) => nav('chart', { code: c.code })} />
        </Region>
      </div>

      {a.risk.top1Weight >= 25 ? (
        <Alert className="border-warn/50 bg-warn/10">
          <TriangleAlert />
          <AlertDescription>상위 1종목 비중이 {formatPercent(a.risk.top1Weight)}로 한도(25%)를 넘었습니다.</AlertDescription>
        </Alert>
      ) : (
        <p className="px-1 text-xs text-muted-foreground">집중도 경고: 상위 1종목 비중 25% 이상일 때 표시됩니다 (현재 {formatPercent(a.risk.top1Weight)}).</p>
      )}

      <Region title="위험 지표" emptyText="위험 지표 데이터가 없습니다">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <KpiCard label="포트폴리오 베타" value={formatRatio(a.risk.beta)} sub={RISK_HELP.beta} />
          <KpiCard label="1일 VaR 95%" value={formatKRW(a.risk.var95OneDay)} sub={`총자산 대비 ${formatPercent(a.risk.var95Rate)} · ${RISK_HELP.var}`} />
          <KpiCard label="상위 1종목 집중도" value={formatPercent(a.risk.top1Weight)} sub={RISK_HELP.top1} />
          <KpiCard label="상위 3종목 집중도" value={formatPercent(a.risk.top3Weight)} sub={RISK_HELP.top3} />
          <KpiCard label="연환산 변동성" value={formatPercent(a.risk.volatilityAnnual)} sub={RISK_HELP.vol} />
          <KpiCard label="최대낙폭 MDD" value={formatPercent(a.risk.maxDrawdown)} sub={RISK_HELP.mdd} />
        </div>
      </Region>
    </div>
  )
}
