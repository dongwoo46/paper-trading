import { useCallback, useMemo, useState } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { getCandles, getStock, POSITIONS, STOCKS, STRATEGIES, type MarketType, type Stock, type Timeframe } from '@/shared/data'
import { formatChangeRate, formatInt, formatKRW, formatSignedInt, formatSignedKRW, formatVolume } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { RangeBar, Region, ToneText } from '@/components/kit'
import { CandlePane, type OverlayLine } from './chart/CandlePane'

const TIMEFRAMES: { value: Timeframe; label: string }[] = [
  { value: '1m', label: '1분' },
  { value: '5m', label: '5분' },
  { value: '1d', label: '1일' },
]
const RANGES = [
  { value: '22', label: '1개월' },
  { value: '66', label: '3개월' },
  { value: 'all', label: '전체' },
]
const MARKETS = ['ALL', 'KOSPI', 'KOSDAQ', 'NASDAQ'] as const
const SORTS = [
  { value: 'name', label: '이름' },
  { value: 'rate', label: '등락률' },
  { value: 'amount', label: '거래대금' },
]
const INDICATORS = [
  { value: 'ma5', label: 'MA5', token: '--chart-3' },
  { value: 'ma20', label: 'MA20', token: '--chart-4' },
  { value: 'ma60', label: 'MA60', token: '--chart-5' },
  { value: 'bb', label: '볼린저(20,2σ)', token: '--chart-2' },
]

function sma(values: number[], period: number): (number | null)[] {
  return values.map((_, i) => (i + 1 < period ? null : values.slice(i + 1 - period, i + 1).reduce((a, b) => a + b, 0) / period))
}
function bollinger(values: number[], period = 20, k = 2) {
  const mid = sma(values, period)
  return mid.map((m, i) => {
    if (m === null) return { mid: null, upper: null, lower: null }
    const w = values.slice(i + 1 - period, i + 1)
    const sd = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / period)
    return { mid: m, upper: m + k * sd, lower: m - k * sd }
  })
}

export function ChartScreen() {
  const { params, nav, accountId, regionState, setRegionState, refresh, refreshing } = useApp()
  const [code, setCode] = useState(params.code ?? STOCKS[0].code)
  const [tf, setTf] = useState<Timeframe>('1d')
  const [range, setRange] = useState('all')
  const [indicators, setIndicators] = useState<string[]>(['ma20', 'ma60'])
  const [query, setQuery] = useState('')
  const [market, setMarket] = useState<(typeof MARKETS)[number]>('ALL')
  const [sortBy, setSortBy] = useState('name')
  const [hover, setHover] = useState<number | null>(null)

  const stock = getStock(code)
  const stocks = useMemo(() => {
    const q = query.trim().toLowerCase()
    const out = STOCKS.filter((s) => (market === 'ALL' || s.market === (market as MarketType)) && (q === '' || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)))
    return out.sort((a, b) => (sortBy === 'name' ? a.name.localeCompare(b.name) : sortBy === 'rate' ? b.changeRate - a.changeRate : b.tradeAmount - a.tradeAmount))
  }, [query, market, sortBy])

  const all = useMemo(() => getCandles(code, tf), [code, tf])
  const candles = useMemo(() => (tf === '1d' && range !== 'all' ? all.slice(-Number(range)) : all), [all, tf, range])
  const closes = useMemo(() => all.map((c) => c.close), [all])
  const offset = all.length - candles.length

  const series = useMemo(() => {
    const ma = { ma5: sma(closes, 5), ma20: sma(closes, 20), ma60: sma(closes, 60) }
    return { ...ma, bb: bollinger(closes) }
  }, [closes])
  const overlays = useMemo<OverlayLine[]>(() => {
    const out: OverlayLine[] = []
    for (const key of ['ma5', 'ma20', 'ma60'] as const) {
      if (indicators.includes(key)) out.push({ key, token: INDICATORS.find((i) => i.value === key)!.token, values: series[key].slice(offset) })
    }
    if (indicators.includes('bb')) {
      out.push({ key: 'bb-u', token: '--chart-2', dashed: true, values: series.bb.map((b) => b.upper).slice(offset) })
      out.push({ key: 'bb-m', token: '--chart-2', values: series.bb.map((b) => b.mid).slice(offset) })
      out.push({ key: 'bb-l', token: '--chart-2', dashed: true, values: series.bb.map((b) => b.lower).slice(offset) })
    }
    return out
  }, [indicators, series, offset])

  const onHover = useCallback((i: number | null) => setHover(i), [])
  const bar = candles[hover ?? candles.length - 1]
  const barIdx = offset + (hover ?? candles.length - 1)

  const dailyCloses = useMemo(() => getCandles(code, '1d').map((c) => c.close), [code])
  const lastClose = dailyCloses[dailyCloses.length - 1]
  const ma20Last = sma(dailyCloses, 20).at(-1) ?? null
  const bbLast = bollinger(dailyCloses).at(-1)
  const gap = ma20Last ? ((lastClose - ma20Last) / ma20Last) * 100 : null
  const pctB = bbLast?.upper != null && bbLast.lower != null ? ((lastClose - bbLast.lower) / (bbLast.upper - bbLast.lower)) * 100 : null
  const held = POSITIONS.find((p) => p.accountId === accountId && p.code === code)
  const operating = STRATEGIES.filter((st) => st.approval === 'OPERATING' && st.universe.includes(code))

  const listState = regionState === 'ready' && stocks.length === 0 ? 'empty' : undefined
  const chartState = regionState === 'ready' && candles.length === 0 ? 'empty' : undefined

  return (
    <div className="grid gap-3 xl:grid-cols-[260px_minmax(0,1fr)_300px]">
      <Region title="종목 목록" hint={`${stocks.length}개`} stateOverride={listState} emptyText="검색 결과가 없습니다" loadingKind="rows" contentClassName="grid gap-2 p-2">
        <div className="relative">
          <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="종목명·코드 검색" className="h-8 pl-7" />
        </div>
        <ToggleGroup variant="outline" size="sm" spacing={0} className="flex w-full" value={[market]} onValueChange={(v) => v.length && setMarket(v[0] as (typeof MARKETS)[number])}>
          {MARKETS.map((m) => (
            <ToggleGroupItem key={m} value={m} className="flex-1 px-1 text-xs">
              {m === 'ALL' ? '전체' : m}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup variant="outline" size="sm" spacing={0} className="flex w-full" value={[sortBy]} onValueChange={(v) => v.length && setSortBy(v[0])}>
          {SORTS.map((s) => (
            <ToggleGroupItem key={s.value} value={s.value} className="flex-1 px-1 text-xs">
              {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ul className="grid divide-y">
          {stocks.map((s: Stock) => (
            <li key={s.code}>
              <button type="button" onClick={() => setCode(s.code)} className={cn('flex w-full items-center justify-between gap-2 px-2 py-2 text-left hover:bg-muted/60', s.code === code && 'bg-muted')}>
                <span className="grid leading-tight">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-[11px] text-muted-foreground">{s.code}</span>
                </span>
                <span className="grid text-right leading-tight tabular-nums">
                  <ToneText value={s.change}>{formatInt(s.price)}</ToneText>
                  <ToneText value={s.changeRate} className="text-[11px]">
                    {formatChangeRate(s.changeRate)}
                  </ToneText>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Region>

      <div className="grid min-w-0 content-start gap-3">
        <Region
          title={`${stock.name} (${stock.code})`}
          stateOverride={chartState}
          emptyText="표시할 봉이 없습니다"
          loadingKind="block"
          actions={
            <>
              <ToggleGroup variant="outline" size="sm" spacing={0} value={[tf]} onValueChange={(v) => v.length && setTf(v[0] as Timeframe)}>
                {TIMEFRAMES.map((t) => (
                  <ToggleGroupItem key={t.value} value={t.value}>
                    {t.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <ToggleGroup variant="outline" size="sm" spacing={0} multiple value={indicators} onValueChange={setIndicators}>
                {INDICATORS.map((i) => (
                  <ToggleGroupItem key={i.value} value={i.value}>
                    {i.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {tf === '1d' && (
                <ToggleGroup variant="outline" size="sm" spacing={0} value={[range]} onValueChange={(v) => v.length && setRange(v[0])}>
                  {RANGES.map((r) => (
                    <ToggleGroupItem key={r.value} value={r.value}>
                      {r.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
              <Button size="icon-sm" variant="outline" aria-label="차트 새로고침" disabled={refreshing} onClick={refresh}>
                <RefreshCw className={cn(refreshing && 'animate-spin')} />
              </Button>
            </>
          }
        >
          {regionState === 'error' && (
            <div className="mb-2 flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-destructive">
              차트 데이터를 불러오지 못했습니다.
              <Button size="xs" variant="outline" onClick={() => setRegionState('ready')}>
                다시 시도
              </Button>
            </div>
          )}
          {regionState === 'loading' ? (
            <Skeleton className="h-[28rem] w-full" />
          ) : (
            <div className="grid gap-2">
              <div className="flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                {bar && (
                  <>
                    <span className="text-muted-foreground">{bar.time.replace('T', ' ')}</span>
                    <span>시 {formatInt(bar.open)}</span>
                    <span>고 {formatInt(bar.high)}</span>
                    <span>저 {formatInt(bar.low)}</span>
                    <ToneText value={bar.close - bar.open}>종 {formatInt(bar.close)}</ToneText>
                    <span>거래량 {formatVolume(bar.volume)}</span>
                  </>
                )}
                {INDICATORS.filter((i) => indicators.includes(i.value) && i.value !== 'bb').map((i) => {
                  const v = series[i.value as 'ma5' | 'ma20' | 'ma60'][barIdx]
                  return (
                    <span key={i.value} className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-full" style={{ background: `var(${i.token})` }} />
                      {i.label} {v === null || v === undefined ? '-' : formatInt(v)}
                    </span>
                  )
                })}
                {indicators.includes('bb') && (
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-full" style={{ background: 'var(--chart-2)' }} />
                    BB {series.bb[barIdx]?.upper == null ? '-' : `${formatInt(series.bb[barIdx].lower!)} ~ ${formatInt(series.bb[barIdx].upper!)}`}
                  </span>
                )}
              </div>
              <CandlePane candles={candles} overlays={overlays} intraday={tf !== '1d'} avgPrice={held?.avgPrice} onHover={onHover} />
            </div>
          )}
        </Region>
      </div>

      <Region title="종목 요약" loadingKind="rows">
        <div className="grid gap-3">
          <div className="grid gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-base font-semibold">{stock.name}</span>
              <span className="text-muted-foreground">{stock.code}</span>
              <Badge variant="outline">{stock.market}</Badge>
              <Badge variant="secondary">{stock.sector}</Badge>
            </div>
            <ToneText value={stock.change} className="text-2xl font-semibold leading-tight">
              {formatInt(stock.price)}
            </ToneText>
            <div className="flex gap-2 text-xs">
              <ToneText value={stock.change}>{formatSignedInt(stock.change)}</ToneText>
              <ToneText value={stock.changeRate}>{formatChangeRate(stock.changeRate)}</ToneText>
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs tabular-nums">
            <dt className="text-muted-foreground">시가</dt>
            <dd className="text-right">{formatKRW(stock.open)}</dd>
            <dt className="text-muted-foreground">고가</dt>
            <dd className="text-right">{formatKRW(stock.dayHigh)}</dd>
            <dt className="text-muted-foreground">저가</dt>
            <dd className="text-right">{formatKRW(stock.dayLow)}</dd>
            <dt className="text-muted-foreground">거래량</dt>
            <dd className="text-right">{formatVolume(stock.volume)}</dd>
            <dt className="text-muted-foreground">거래대금</dt>
            <dd className="text-right">{formatKRW(stock.tradeAmount)}</dd>
            <dt className="text-muted-foreground">베타</dt>
            <dd className="text-right">{stock.beta.toFixed(2)}</dd>
          </dl>
          <div className="grid gap-1">
            <span className="text-[11px] text-muted-foreground">52주 고저</span>
            <RangeBar low={stock.low52} high={stock.high52} value={stock.price} />
            <span className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>{formatInt(stock.low52)}</span>
              <span>{formatInt(stock.high52)}</span>
            </span>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-muted/50 p-2 text-xs">
            <dt className="text-muted-foreground">20일선 이격</dt>
            <dd className="text-right tabular-nums">{gap === null ? '-' : <ToneText value={gap}>{formatChangeRate(gap)}</ToneText>}</dd>
            <dt className="text-muted-foreground">볼린저 %B</dt>
            <dd className="text-right tabular-nums">{pctB === null ? '-' : `${pctB.toFixed(1)}%`}</dd>
            {operating.length > 0 && (
              <>
                <dt className="text-muted-foreground">운영 전략</dt>
                <dd className="text-right">{operating.map((o) => o.name).join(', ')}</dd>
              </>
            )}
          </dl>
          {held && (
            <p className="rounded-lg border p-2 text-xs">
              보유: {formatInt(held.qty)}주 · 평균 {formatKRW(held.avgPrice)} · <ToneText value={held.pnl}>{formatSignedKRW(held.pnl)}</ToneText>
            </p>
          )}
          <Button onClick={() => nav('order', { code })}>주문하기</Button>
        </div>
      </Region>
    </div>
  )
}
