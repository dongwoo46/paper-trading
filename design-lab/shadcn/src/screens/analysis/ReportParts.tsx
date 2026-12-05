import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { BACKTEST, type BacktestParam, type BacktestTrade, type FactorExposure, type HeatmapRow } from '@/shared/data'
import { formatChangeRate, formatPercent, formatRatio, tone } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Button } from '@/components/ui/button'
import { DataTable, Region, ToneText, toneBg, type Column } from '@/components/kit'

const tableCls = 'text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:h-8 [&_th]:px-2'

/* E. 월별 수익률 히트맵 */
export function Heatmap({ rows }: { rows: HeatmapRow[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.months.map((m) => Math.abs(m ?? 0))))
  const cellStyle = (v: number | null) => (v === null || v === 0 ? undefined : { backgroundColor: `color-mix(in oklab, var(${v > 0 ? '--up' : '--down'}) ${Math.round((Math.abs(v) / max) * 55) + 5}%, transparent)` })
  return (
    <Region title="월별 수익률" hint="셀 색 농도 = 크기, 색상 = 방향" emptyText="월별 수익률 데이터가 없습니다" loadingKind="rows">
      <Table className={tableCls}>
        <TableHeader className="bg-muted/40">
          <TableRow>
            <TableHead>연도</TableHead>
            {Array.from({ length: 12 }, (_, i) => (
              <TableHead key={i} className="text-right">
                {i + 1}월
              </TableHead>
            ))}
            <TableHead className="text-right">연간</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.year}>
              <TableCell className="font-medium">{r.year}</TableCell>
              {r.months.map((m, i) => (
                <TableCell key={i} className="text-right tabular-nums" style={cellStyle(m)}>
                  {m === null ? '-' : <ToneText value={m} className="text-foreground">{m.toFixed(2)}</ToneText>}
                </TableCell>
              ))}
              <TableCell className="text-right font-semibold tabular-nums" style={cellStyle(r.total)}>
                {r.total.toFixed(2)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>하락 큼</span>
        {[-60, -30, -8, 0, 8, 30, 60].map((p) => (
          <span key={p} className="h-3 w-7 rounded-sm border" style={p === 0 ? undefined : { backgroundColor: `color-mix(in oklab, var(${p > 0 ? '--up' : '--down'}) ${Math.abs(p)}%, transparent)` }} />
        ))}
        <span>상승 큼</span>
      </div>
    </Region>
  )
}

/* F. 거래 통계 + 승/패 분포 */
export function TradeStats() {
  const s = BACKTEST.tradeStats
  const items: { label: string; value: React.ReactNode }[] = [
    { label: '거래 수', value: `${s.count}회` },
    { label: '승률', value: formatPercent(s.winRate) },
    { label: '손익비', value: formatRatio(s.payoffRatio) },
    { label: '프로핏 팩터', value: formatRatio(s.profitFactor) },
    { label: '평균 수익', value: <ToneText value={s.avgWin}>{formatChangeRate(s.avgWin)}</ToneText> },
    { label: '평균 손실', value: <ToneText value={s.avgLoss}>{formatChangeRate(s.avgLoss)}</ToneText> },
    { label: '평균 보유일', value: `${s.avgHoldDays.toFixed(1)}일` },
    { label: '최대 수익', value: <ToneText value={s.maxWin}>{formatChangeRate(s.maxWin)}</ToneText> },
    { label: '최대 손실', value: <ToneText value={s.maxLoss}>{formatChangeRate(s.maxLoss)}</ToneText> },
    { label: '최대 연속 손실', value: `${s.maxConsecutiveLosses}회` },
  ]
  return (
    <Region title="거래 통계" emptyText="거래 통계 데이터가 없습니다">
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-5">
          {items.map((i) => (
            <div key={i.label} className="grid gap-0.5">
              <span className="text-[11px] text-muted-foreground">{i.label}</span>
              <span className="text-sm font-semibold tabular-nums">{i.value}</span>
            </div>
          ))}
        </div>
        <div className="grid gap-1">
          <div className="flex justify-between text-xs tabular-nums">
            <span className="text-up">승 {formatPercent(s.winRate)}</span>
            <span className="text-down">패 {formatPercent(100 - s.winRate)}</span>
          </div>
          <div className="flex h-2 overflow-hidden rounded-full">
            <div className="bg-up" style={{ width: `${s.winRate}%` }} />
            <div className="flex-1 bg-down" />
          </div>
        </div>
      </div>
    </Region>
  )
}

/* G. 위험지표 */
const RISK_ROWS: { key: keyof typeof BACKTEST.riskMetrics; label: string; desc: string; fmt: (v: number) => string }[] = [
  { key: 'sharpe', label: '샤프', desc: '변동성 1단위당 초과수익', fmt: formatRatio },
  { key: 'sortino', label: '소르티노', desc: '하방 변동성만 반영한 위험조정수익', fmt: formatRatio },
  { key: 'calmar', label: '칼마', desc: 'CAGR 대비 최대낙폭 비율', fmt: formatRatio },
  { key: 'mdd', label: 'MDD(%)', desc: '고점 대비 최대 하락폭', fmt: formatPercent },
  { key: 'volatility', label: '연 변동성(%)', desc: '일간 수익률 표준편차의 연환산', fmt: formatPercent },
  { key: 'downsideDeviation', label: '하방편차(%)', desc: '목표 수익 미만 수익률의 변동성', fmt: formatPercent },
  { key: 'var95', label: '일간 VaR 95%(%)', desc: '95% 신뢰수준 일간 최대 예상 손실', fmt: formatPercent },
]
export function RiskMetrics() {
  return (
    <Region title="위험지표" emptyText="위험지표 데이터가 없습니다" loadingKind="rows">
      <Table className={tableCls}>
        <TableHeader className="bg-muted/40">
          <TableRow>
            <TableHead>항목</TableHead>
            <TableHead className="text-right">값</TableHead>
            <TableHead>설명</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {RISK_ROWS.map((r) => (
            <TableRow key={r.key}>
              <TableCell className="font-medium">{r.label}</TableCell>
              <TableCell className="text-right tabular-nums">{r.fmt(BACKTEST.riskMetrics[r.key])}</TableCell>
              <TableCell className="text-muted-foreground">{r.desc}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Region>
  )
}

/* H. 팩터 노출 */
export function FactorTable() {
  const max = Math.max(...BACKTEST.factors.map((f) => Math.abs(f.exposure)), 0.01)
  const columns: Column<FactorExposure>[] = [
    { key: 'factor', header: '팩터', cell: (f) => f.factor },
    {
      key: 'exposure',
      header: '노출도',
      align: 'right',
      cell: (f) => (
        <span className="flex items-center justify-end gap-2">
          <span className="relative h-1.5 w-24 rounded-full bg-muted">
            <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
            <span className={`absolute inset-y-0 rounded-full ${toneBg[tone(f.exposure)]}`} style={f.exposure >= 0 ? { left: '50%', width: `${(f.exposure / max) * 50}%` } : { right: '50%', width: `${(Math.abs(f.exposure) / max) * 50}%` }} />
          </span>
          <span className="w-12">{f.exposure > 0 ? '+' : ''}{f.exposure.toFixed(2)}</span>
        </span>
      ),
    },
    {
      key: 't',
      header: 't값',
      align: 'right',
      cell: (f) => (
        <span className="inline-flex items-center gap-1.5">
          {Math.abs(f.tStat) >= 2 && <Badge variant="secondary">유의</Badge>}
          {f.tStat.toFixed(2)}
        </span>
      ),
    },
    { key: 'contrib', header: '기여(%p)', align: 'right', cell: (f) => <ToneText value={f.contribution}>{formatChangeRate(f.contribution)}</ToneText> },
  ]
  return (
    <Region title="팩터 노출" emptyText="팩터 노출 데이터가 없습니다" loadingKind="rows">
      <DataTable columns={columns} rows={BACKTEST.factors} rowKey={(f) => f.factor} />
    </Region>
  )
}

/* I. 파라미터 */
export function ParamTable() {
  const columns: Column<BacktestParam>[] = [
    { key: 'name', header: '이름', cell: (p) => <code className="text-xs">{p.name}</code> },
    { key: 'value', header: '값', align: 'right', cell: (p) => p.value },
    { key: 'range', header: '범위', align: 'right', cell: (p) => p.range },
    { key: 'desc', header: '설명', cell: (p) => <span className="text-muted-foreground">{p.description}</span> },
  ]
  return (
    <Region title="파라미터" emptyText="파라미터가 없습니다" loadingKind="rows">
      <DataTable columns={columns} rows={BACKTEST.params} rowKey={(p) => p.name} />
    </Region>
  )
}

/* 개별 거래 (접이식) */
export function TradeList() {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | 'win' | 'loss'>('all')
  const rows = useMemo(() => BACKTEST.trades.filter((t) => (filter === 'all' ? true : filter === 'win' ? t.pnlRate > 0 : t.pnlRate <= 0)), [filter])
  const columns: Column<BacktestTrade>[] = [
    { key: 'id', header: '번호', cell: (t) => t.id },
    { key: 'name', header: '종목', cell: (t) => t.name },
    { key: 'entry', header: '진입일', cell: (t) => t.entryDate },
    { key: 'exit', header: '청산일', cell: (t) => t.exitDate },
    { key: 'hold', header: '보유일', align: 'right', cell: (t) => `${t.holdDays}일`, sort: (a, b) => a.holdDays - b.holdDays },
    { key: 'rate', header: '수익률(%)', align: 'right', cell: (t) => <ToneText value={t.pnlRate}>{formatChangeRate(t.pnlRate)}</ToneText>, sort: (a, b) => a.pnlRate - b.pnlRate },
  ]
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Region
        title={`개별 거래 ${BACKTEST.trades.length}건`}
        emptyText="거래 내역이 없습니다"
        loadingKind="rows"
        actions={
          <>
            {open && (
              <ToggleGroup variant="outline" size="sm" spacing={0} value={[filter]} onValueChange={(v) => v.length && setFilter(v[0] as typeof filter)}>
                <ToggleGroupItem value="all">전체</ToggleGroupItem>
                <ToggleGroupItem value="win">승</ToggleGroupItem>
                <ToggleGroupItem value="loss">패</ToggleGroupItem>
              </ToggleGroup>
            )}
            <CollapsibleTrigger render={<Button size="sm" variant="outline" />}>
              {open ? '접기' : '펼치기'}
              <ChevronDown className={open ? 'rotate-180' : ''} />
            </CollapsibleTrigger>
          </>
        }
      >
        <CollapsibleContent>
          <DataTable columns={columns} rows={rows} rowKey={(t) => String(t.id)} pageSize={15} defaultSort={{ key: 'rate', dir: 'desc' }} />
        </CollapsibleContent>
        {!open && <p className="text-xs text-muted-foreground">펼치면 개별 거래 표가 표시됩니다.</p>}
      </Region>
    </Collapsible>
  )
}

