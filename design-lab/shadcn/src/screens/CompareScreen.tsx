import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { ChevronDown, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { BASELINE_PERF, CLONE_ACCOUNTS, getComparisonRows, getStrategy, STRATEGY_PERFORMANCE, type ComparisonRow, type PerfSeries } from '@/shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatRatio, tone } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ApprovalBadge, DataTable, ModeBadge, OrderableBadge, Region, ToneText, type Column } from '@/components/kit'

const KIND_LABEL = { STRATEGY: '내 전략', CLONE: '타인 전략 복제', BASELINE: 'baseline' } as const
const LINE_TOKENS = ['--chart-1', '--chart-3', '--chart-4', '--chart-5']
const RANGES = [
  { value: '22', label: '1개월' },
  { value: '90', label: '3개월' },
]
const BASIS_LABEL = { LIVE_SIM: '실시간 모의', BACKTEST: '백테스트' }

const clones = CLONE_ACCOUNTS
const kindOf = (id: string, fallback: ComparisonRow['kind']): ComparisonRow['kind'] => (clones.find((c) => c.id === id)?.sourceType === 'MINE' ? 'STRATEGY' : fallback)
const best = (rows: ComparisonRow[], key: 'cumReturn' | 'excess' | 'mdd' | 'sharpe' | 'winRate' | 'payoffRatio') => Math.max(...rows.filter((r) => r.kind !== 'BASELINE' || (key !== 'winRate' && key !== 'payoffRatio')).map((r) => r[key]))

function Metric({ rows, row, k, fmt, toned }: { rows: ComparisonRow[]; row: ComparisonRow; k: Parameters<typeof best>[1]; fmt: (v: number) => string; toned?: boolean }) {
  if (row.kind === 'BASELINE' && (k === 'winRate' || k === 'payoffRatio')) return <>-</>
  const top = row[k] === best(rows, k)
  const text = toned ? <ToneText value={row[k]}>{fmt(row[k])}</ToneText> : fmt(row[k])
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      {top && (
        <Badge variant="secondary" className="gap-0.5 px-1">
          <Trophy className="size-3" />
          최고
        </Badge>
      )}
      {text}
    </span>
  )
}

function rebase(series: PerfSeries, n: number) {
  const slice = series.series.slice(-n)
  const c0 = slice[0].cumReturn
  return slice.map((p) => ({ date: p.date, v: Math.round(((((1 + p.cumReturn / 100) / (1 + c0 / 100)) - 1) * 100) * 100) / 100 }))
}

export function CompareScreen() {
  const [selected, setSelected] = useState<string[]>(clones.map((c) => c.id))
  const [range, setRange] = useState('90')
  const [open, setOpen] = useState(false)

  const allRows = useMemo(() => getComparisonRows().map((r) => ({ ...r, kind: kindOf(r.id, r.kind) })), [])
  const rows = allRows.filter((r) => r.kind === 'BASELINE' || selected.includes(r.id))
  const series: PerfSeries[] = [BASELINE_PERF, ...clones.filter((c) => selected.includes(c.id)).map((c) => c.perf)]
  const n = Number(range)
  const chartData = useMemo(() => {
    const cols = series.map((s) => ({ id: s.id, data: rebase(s, n) }))
    return cols[0].data.map((p, i) => Object.fromEntries([['date', p.date], ...cols.map((c) => [c.id, c.data[i].v])]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, n])
  const config = Object.fromEntries(series.map((s, i) => [s.id, { label: s.name, color: `var(${LINE_TOKENS[i % LINE_TOKENS.length]})` }])) as ChartConfig

  const columns: Column<ComparisonRow>[] = [
    {
      key: 'name',
      header: '대상',
      cell: (r) => {
        const c = clones.find((x) => x.id === r.id)
        return (
          <span className="flex items-center gap-2">
            <span className="font-medium">{r.name}</span>
            {c ? <ModeBadge mode={c.mode} /> : <Badge variant="outline">baseline</Badge>}
          </span>
        )
      },
    },
    { key: 'kind', header: '구분', align: 'center', cell: (r) => KIND_LABEL[r.kind] },
    { key: 'cum', header: '누적수익률', align: 'right', cell: (r) => <Metric rows={rows} row={r} k="cumReturn" fmt={formatChangeRate} toned />, sort: (a, b) => a.cumReturn - b.cumReturn },
    { key: 'excess', header: 'baseline 대비 초과수익(%p)', align: 'right', cell: (r) => <Metric rows={rows} row={r} k="excess" fmt={formatChangeRate} toned />, sort: (a, b) => a.excess - b.excess },
    { key: 'mdd', header: 'MDD', align: 'right', cell: (r) => <Metric rows={rows} row={r} k="mdd" fmt={formatPercent} />, sort: (a, b) => a.mdd - b.mdd },
    { key: 'sharpe', header: '샤프', align: 'right', cell: (r) => <Metric rows={rows} row={r} k="sharpe" fmt={formatRatio} />, sort: (a, b) => a.sharpe - b.sharpe },
    { key: 'win', header: '승률', align: 'right', cell: (r) => <Metric rows={rows} row={r} k="winRate" fmt={formatPercent} />, sort: (a, b) => a.winRate - b.winRate },
    { key: 'payoff', header: '손익비', align: 'right', cell: (r) => <Metric rows={rows} row={r} k="payoffRatio" fmt={formatRatio} />, sort: (a, b) => a.payoffRatio - b.payoffRatio },
  ]
  const baselineRow = rows.find((r) => r.kind === 'BASELINE')
  const others = rows.filter((r) => r.kind !== 'BASELINE')

  const perfColumns: Column<PerfSeries>[] = [
    { key: 'name', header: '전략명', cell: (p) => p.name },
    { key: 'v', header: '버전', align: 'center', cell: (p) => `v${getStrategy(p.id).version}` },
    {
      key: 'approval',
      header: '승인 상태',
      align: 'center',
      cell: (p) => (
        <span className="inline-flex items-center gap-1.5">
          <ApprovalBadge status={getStrategy(p.id).approval} />
          {getStrategy(p.id).approval !== 'OPERATING' && <OrderableBadge approval={getStrategy(p.id).approval} engine={getStrategy(p.id).engine} />}
        </span>
      ),
    },
    { key: 'basis', header: '기준', align: 'center', cell: (p) => <Badge variant={p.basis === 'BACKTEST' ? 'secondary' : 'outline'}>{BASIS_LABEL[p.basis]}</Badge> },
    { key: 'cum', header: '누적수익률', align: 'right', cell: (p) => <ToneText value={p.stats.cumReturn}>{formatChangeRate(p.stats.cumReturn)}</ToneText>, sort: (a, b) => a.stats.cumReturn - b.stats.cumReturn },
    { key: 'mdd', header: 'MDD', align: 'right', cell: (p) => formatPercent(p.stats.mdd), sort: (a, b) => a.stats.mdd - b.stats.mdd },
    { key: 'sharpe', header: '샤프', align: 'right', cell: (p) => formatRatio(p.stats.sharpe), sort: (a, b) => a.stats.sharpe - b.stats.sharpe },
    { key: 'win', header: '승률', align: 'right', cell: (p) => formatPercent(p.stats.winRate), sort: (a, b) => a.stats.winRate - b.stats.winRate },
    { key: 'payoff', header: '손익비', align: 'right', cell: (p) => formatRatio(p.stats.payoffRatio), sort: (a, b) => a.stats.payoffRatio - b.stats.payoffRatio },
  ]

  const selectedClones = clones.filter((c) => selected.includes(c.id))
  return (
    <div className="grid gap-3">
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium">내 전략과 다른 사람 전략을 복제한 별도 계좌에서 같은 기간·같은 초기자본으로 운영한 결과를 비교합니다.</div>

      <Region title="비교 대상" stateOverride="ready">
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-1.5 text-xs">
            <Checkbox checked disabled />
            {BASELINE_PERF.name} <Badge variant="outline">고정</Badge>
          </label>
          {clones.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs">
              <Checkbox checked={selected.includes(c.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, c.id] : s.filter((x) => x !== c.id)))} />
              {c.name}
            </label>
          ))}
        </div>
      </Region>

      <Region title="비교 표" hint="baseline 고정 · 지표별 최고값 표식" emptyText="비교할 계좌를 선택하세요" loadingKind="rows">
        {baselineRow && (
          <div className="mb-2 rounded-lg border bg-muted/30">
            <DataTable columns={columns} rows={[baselineRow]} rowKey={(r) => r.id} />
          </div>
        )}
        {others.length > 0 ? (
          <DataTable columns={columns} rows={others} rowKey={(r) => r.id} defaultSort={{ key: 'cum', dir: 'desc' }} />
        ) : (
          <p className="text-xs text-muted-foreground">비교할 복제 계좌가 선택되지 않았습니다.</p>
        )}
      </Region>

      <Region
        title="누적수익률 곡선"
        hint="시작 = 0%"
        emptyText="비교할 계좌를 선택하세요"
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
        {selected.length === 0 && <p className="mb-2 text-xs text-muted-foreground">baseline 선만 표시합니다. 비교할 복제 계좌를 선택하면 선이 추가됩니다.</p>}
        <ChartContainer config={config} className="h-64 w-full">
          <LineChart data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={32} tickFormatter={(d: string) => d.slice(5)} />
            <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            {series.map((s) => (
              <Line key={s.id} dataKey={s.id} type="monotone" stroke={`var(--color-${s.id})`} strokeWidth={s.kind === 'BASELINE' ? 1.5 : 1.75} strokeDasharray={s.kind === 'BASELINE' ? '5 4' : undefined} dot={false} />
            ))}
          </LineChart>
        </ChartContainer>
      </Region>

      <Region title="구간별 성과" emptyText="비교할 계좌를 선택하세요" loadingKind="rows">
        <Table className="text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:h-8 [&_th]:px-2">
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead>구간</TableHead>
              {selectedClones.map((c) => (
                <TableHead key={c.id} className="text-right">
                  {c.name}(%)
                </TableHead>
              ))}
              <TableHead className="text-right">baseline(%)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {BASELINE_PERF.segments.map((seg, i) => (
              <TableRow key={seg.label}>
                <TableCell>{seg.label}</TableCell>
                {selectedClones.map((c) => {
                  const v = c.perf.segments[i].strategy
                  const over = v > seg.strategy
                  return (
                    <TableCell key={c.id} className="text-right tabular-nums">
                      <ToneText value={v}>{formatChangeRate(v)}</ToneText>
                      {over && <span className="ml-1.5 text-[11px] text-muted-foreground">▲ 초과</span>}
                    </TableCell>
                  )
                })}
                <TableCell className="text-right tabular-nums">
                  <span className={tone(seg.strategy) === 'flat' ? '' : ''}>
                    <ToneText value={seg.strategy}>{formatChangeRate(seg.strategy)}</ToneText>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Region>

      <Region title="복제 계좌" hint="3개" emptyText="복제 계좌가 없습니다" loadingKind="rows">
        <div className="grid gap-3 lg:grid-cols-3">
          {clones.map((c) => (
            <div key={c.id} className="grid gap-2 rounded-lg border p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{c.name}</span>
                <ModeBadge mode={c.mode} />
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">출처</dt>
                <dd>{c.sourceType === 'MINE' ? '내 전략' : c.sourceOwner}</dd>
                <dt className="text-muted-foreground">원본 전략</dt>
                <dd>{c.sourceStrategyName}</dd>
                <dt className="text-muted-foreground">시작일</dt>
                <dd>{c.startedAt}</dd>
                <dt className="text-muted-foreground">현재 평가금액</dt>
                <dd className="tabular-nums">{formatKRW(c.currentEquity)}</dd>
                <dt className="text-muted-foreground">누적수익률</dt>
                <dd className="tabular-nums">
                  <ToneText value={c.perf.stats.cumReturn}>{formatChangeRate(c.perf.stats.cumReturn)}</ToneText>
                </dd>
              </dl>
              {c.sourceType === 'COPIED' && <p className="text-[11px] text-muted-foreground">복제본이며 원본과 독립된 별도 계좌에서 운영됩니다</p>}
              <Button size="xs" variant="outline" className="justify-self-start" onClick={() => toast.info('복제 설정 보기는 비교용 구현에서 자리만 둡니다')}>
                복제 설정 보기
              </Button>
            </div>
          ))}
        </div>
      </Region>

      <Collapsible open={open} onOpenChange={setOpen}>
        <Region
          title="전략 버전별 성과"
          hint={`내부 전략 ${STRATEGY_PERFORMANCE.length}개`}
          emptyText="전략 성과가 없습니다"
          loadingKind="rows"
          actions={
            <CollapsibleTrigger render={<Button size="sm" variant="outline" />}>
              {open ? '접기' : '펼치기'}
              <ChevronDown className={open ? 'rotate-180' : ''} />
            </CollapsibleTrigger>
          }
        >
          <CollapsibleContent>
            <DataTable columns={perfColumns} rows={STRATEGY_PERFORMANCE} rowKey={(p) => p.id} />
          </CollapsibleContent>
          {!open && <p className="text-xs text-muted-foreground">승인 전 전략은 기준이 «백테스트»이며 «주문 불가»로 표시됩니다.</p>}
        </Region>
      </Collapsible>
    </div>
  )
}
