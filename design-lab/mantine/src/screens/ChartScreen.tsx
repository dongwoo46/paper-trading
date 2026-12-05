import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActionIcon, Badge, Box, Button, Chip, Group, Loader, Paper, ScrollArea, SegmentedControl, SimpleGrid, Stack, Text, TextInput, UnstyledButton, useComputedColorScheme,
} from '@mantine/core'
import { IconRefresh, IconSearch } from '@tabler/icons-react'
import {
  CandlestickSeries, ColorType, createChart, CrosshairMode, HistogramSeries, LineSeries, LineStyle, type IChartApi, type MouseEventParams, type Time,
} from 'lightweight-charts'
import { useApp } from '../appContext'
import { Area, Delta, RangeBar } from '../ui'
import { themeColor } from '../uiUtil'
import { getCandles, getStock, POSITIONS, STOCKS, type Candle, type MarketType, type Timeframe } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatKRWCompact, formatPercent, formatQty, formatSignedKRW, formatVolume } from '../shared/format'

const TFS = [{ value: '1m', label: '1분' }, { value: '5m', label: '5분' }, { value: '1d', label: '1일' }]
const LENS = [{ value: '22', label: '1개월' }, { value: '63', label: '3개월' }, { value: '999', label: '전체' }]
const SORTS = [{ value: 'name', label: '이름' }, { value: 'rate', label: '등락률' }, { value: 'amount', label: '거래대금' }]
const INDS = [{ v: 'ma5', l: 'MA5', c: 'orange-6' }, { v: 'ma20', l: 'MA20', c: 'teal-6' }, { v: 'ma60', l: 'MA60', c: 'grape-6' }, { v: 'bb', l: '볼린저(20,2σ)', c: 'cyan-6' }]
const BB_SIGMA = 2

const toTime = (t: string): Time => (t.length === 10 ? (t as Time) : ((Date.parse(`${t}:00Z`) / 1000) as Time))
const keyOf = (t: Time | string): string => String(t)

function sma(closes: number[], n: number): (number | null)[] {
  return closes.map((_, i) => (i + 1 < n ? null : closes.slice(i + 1 - n, i + 1).reduce((a, b) => a + b, 0) / n))
}
function bollinger(closes: number[], n: number) {
  const mid = sma(closes, n)
  return closes.map((_, i) => {
    const m = mid[i]
    if (m === null) return null
    const w = closes.slice(i + 1 - n, i + 1)
    const sd = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / n)
    return { mid: m, up: m + BB_SIGMA * sd, lo: m - BB_SIGMA * sd }
  })
}

interface Legend { time: string; o: number; h: number; l: number; c: number; v: number; ma5: number | null; ma20: number | null; ma60: number | null; bb: { up: number; lo: number } | null }

function useSeriesData(code: string, tf: Timeframe, len: number) {
  return useMemo(() => {
    const all: Candle[] = getCandles(code, tf)
    const closes = all.map((c) => c.close)
    const ma5 = sma(closes, 5)
    const ma20 = sma(closes, 20)
    const ma60 = sma(closes, 60)
    const bb = bollinger(closes, 20)
    const from = tf === '1d' ? Math.max(0, all.length - len) : 0
    const idx = all.map((_, i) => i).slice(from)
    return { candles: idx.map((i) => all[i]), ma5: idx.map((i) => ma5[i]), ma20: idx.map((i) => ma20[i]), ma60: idx.map((i) => ma60[i]), bb: idx.map((i) => bb[i]) }
  }, [code, tf, len])
}

function CandlePane({ code, tf, len, inds, avg, onLegend }: { code: string; tf: Timeframe; len: number; inds: string[]; avg: number | null; onLegend: (l: Legend) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const scheme = useComputedColorScheme('light')
  const d = useSeriesData(code, tf, len)

  useEffect(() => {
    const el = ref.current
    if (!el || d.candles.length === 0) return
    let chart: IChartApi | null = null
    const raf = requestAnimationFrame(() => {
      const up = themeColor('red-6')
      const down = themeColor('blue-6')
      const border = themeColor('gray-3')
      chart = createChart(el, {
        autoSize: true,
        layout: { background: { type: ColorType.Solid, color: scheme === 'dark' ? themeColor('dark-8') : themeColor('white') }, textColor: scheme === 'dark' ? themeColor('gray-4') : themeColor('gray-7'), panes: { separatorColor: border } },
        grid: { vertLines: { color: scheme === 'dark' ? themeColor('dark-6') : themeColor('gray-1') }, horzLines: { color: scheme === 'dark' ? themeColor('dark-6') : themeColor('gray-1') } },
        crosshair: { mode: CrosshairMode.Normal },
        rightPriceScale: { borderColor: border }, timeScale: { borderColor: border, timeVisible: tf !== '1d', secondsVisible: false },
        localization: { locale: 'ko-KR', priceFormatter: (p: number) => formatInt(p) },
      })
      const candle = chart.addSeries(CandlestickSeries, { upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down, priceLineVisible: false })
      candle.setData(d.candles.map((c) => ({ time: toTime(c.time), open: c.open, high: c.high, low: c.low, close: c.close })))
      const last = d.candles[d.candles.length - 1]
      candle.createPriceLine({ price: last.close, color: last.close >= last.open ? up : down, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: '현재' })

      if (avg) candle.createPriceLine({ price: avg, color: themeColor('indigo-6'), lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: true, title: '평단' })

      const line = (vals: (number | null)[], color: string, width: 1 | 2 = 1, style: LineStyle = LineStyle.Solid) => {
        const s = chart!.addSeries(LineSeries, { color, lineWidth: width, lineStyle: style, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
        s.setData(vals.flatMap((v, i) => (v === null ? [] : [{ time: toTime(d.candles[i].time), value: v }])))
      }
      if (inds.includes('ma5')) line(d.ma5, themeColor('orange-6'))
      if (inds.includes('ma20')) line(d.ma20, themeColor('teal-6'))
      if (inds.includes('ma60')) line(d.ma60, themeColor('grape-6'))
      if (inds.includes('bb')) {
        line(d.bb.map((b) => b?.up ?? null), themeColor('cyan-6'), 1, LineStyle.Dotted)
        line(d.bb.map((b) => b?.lo ?? null), themeColor('cyan-6'), 1, LineStyle.Dotted)
      }
      const vol = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }, 1)
      vol.setData(d.candles.map((c) => ({ time: toTime(c.time), value: c.volume, color: c.close >= c.open ? themeColor('red-4') : themeColor('blue-4') })))
      chart.panes()[0]?.setStretchFactor(3)
      chart.panes()[1]?.setStretchFactor(1)
      chart.timeScale().fitContent()

      const byKey = new Map(d.candles.map((c, i) => [keyOf(toTime(c.time)), i]))
      const emit = (i: number) => {
        const c = d.candles[i]
        onLegend({ time: c.time.replace('T', ' '), o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume, ma5: d.ma5[i], ma20: d.ma20[i], ma60: d.ma60[i], bb: d.bb[i] ? { up: d.bb[i]!.up, lo: d.bb[i]!.lo } : null })
      }
      emit(d.candles.length - 1)
      chart.subscribeCrosshairMove((p: MouseEventParams) => {
        const i = p.time === undefined ? undefined : byKey.get(keyOf(p.time))
        emit(i ?? d.candles.length - 1)
      })
    })
    return () => { cancelAnimationFrame(raf); chart?.remove() }
  }, [d, tf, inds, scheme, onLegend, avg])

  return <div ref={ref} style={{ height: 520, width: '100%' }} />
}

export default function ChartScreen() {
  const { code, setCode, go, accountId, demo, setDemo, refreshing, refresh, strategies } = useApp()
  const [q, setQ] = useState('')
  const [market, setMarket] = useState('전체')
  const [sort, setSort] = useState('name')
  const [tf, setTf] = useState<Timeframe>('1d')
  const [len, setLen] = useState('63')
  const [inds, setInds] = useState<string[]>(['ma20'])
  const [legend, setLegend] = useState<Legend | null>(null)

  const list = useMemo(() => {
    const r = STOCKS.filter((s) => (market === '전체' || s.market === (market as MarketType)) && (s.name.toLowerCase().includes(q.toLowerCase()) || s.code.includes(q)))
    return r.sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name, 'ko') : sort === 'rate' ? b.changeRate - a.changeRate : b.tradeAmount - a.tradeAmount))
  }, [q, market, sort])
  const s = getStock(code)
  const opStrategies = strategies.filter((x) => x.approval === 'OPERATING' && x.universe.includes(code))
  const held = POSITIONS.find((p) => p.accountId === accountId && p.code === code)
  const ma20Gap = legend?.ma20 ? ((legend.c / legend.ma20) - 1) * 100 : null
  const pctB = legend?.bb ? ((legend.c - legend.bb.lo) / (legend.bb.up - legend.bb.lo)) * 100 : null
  const chartOn = demo === 'ready'

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[250px_minmax(0,1fr)] 2xl:grid-cols-[250px_minmax(0,1fr)_290px]">
      <Area title="종목" flush emptyText="검색 결과가 없습니다" skeleton={8} onRetry={() => setDemo('ready')}>
        <Stack gap="xs" p="xs">
          <TextInput size="xs" placeholder="종목명·코드" leftSection={<IconSearch size={14} />} value={q} onChange={(e) => setQ(e.currentTarget.value)} aria-label="종목 검색" />
          <Chip.Group value={market} onChange={(v) => setMarket(v as string)}>
            <Group gap={4}>{['전체', 'KOSPI', 'KOSDAQ', 'NASDAQ'].map((m) => <Chip key={m} value={m} size="xs">{m}</Chip>)}</Group>
          </Chip.Group>
          <SegmentedControl fullWidth value={sort} onChange={setSort} data={SORTS} />
        </Stack>
        <ScrollArea h={440}>
          {(demo === 'empty' ? [] : list).length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">검색 결과가 없습니다</Text> :
            list.map((x) => (
              <UnstyledButton key={x.code} w="100%" px="sm" py={6} onClick={() => setCode(x.code)} aria-pressed={x.code === code}
                style={{ borderTop: '1px solid var(--mantine-color-default-border)', background: x.code === code ? 'var(--mantine-color-indigo-light)' : undefined }}>
                <Group justify="space-between" wrap="nowrap">
                  <div><Text size="xs" fw={650}>{x.name}</Text><Text size="xs" c="dimmed">{x.code}</Text></div>
                  <div style={{ textAlign: 'right' }}><Text size="xs" fw={600}>{formatInt(x.price)}</Text><Text size="xs"><Delta value={x.changeRate} text={formatChangeRate(x.changeRate)} /></Text></div>
                </Group>
              </UnstyledButton>
            ))}
        </ScrollArea>
      </Area>

      <Area title={`${s.name} 차트`} emptyText="표시할 봉이 없습니다" skeleton={10} onRetry={() => setDemo('ready')} errorText="차트 데이터를 불러오지 못했습니다."
        extra={
          <Group gap="xs">
            <SegmentedControl value={tf} onChange={(v) => setTf(v as Timeframe)} data={TFS} />
            {tf === '1d' && <SegmentedControl value={len} onChange={setLen} data={LENS} />}
            <ActionIcon variant="default" onClick={refresh} disabled={refreshing} aria-label="차트 새로고침">{refreshing ? <Loader size={14} /> : <IconRefresh size={16} />}</ActionIcon>
          </Group>
        }>
        <Stack gap="xs">
          <Chip.Group multiple value={inds} onChange={setInds}>
            <Group gap={6}>{INDS.map((i) => <Chip key={i.v} value={i.v} size="xs" color={i.c.split('-')[0]}>{i.l}</Chip>)}</Group>
          </Chip.Group>
          {legend && (
            <Group gap="sm" style={{ fontSize: 'var(--mantine-font-size-xs)' }}>
              <Text size="xs" fw={700}>{legend.time}</Text>
              <Text size="xs">시 {formatInt(legend.o)}</Text><Text size="xs">고 {formatInt(legend.h)}</Text><Text size="xs">저 {formatInt(legend.l)}</Text>
              <Text size="xs" fw={700}>종 <Delta value={legend.c - legend.o} text={formatInt(legend.c)} /></Text><Text size="xs">거래량 {formatVolume(legend.v)}</Text>
              {inds.includes('ma5') && legend.ma5 && <Text size="xs" c="orange.6">MA5 {formatInt(legend.ma5)}</Text>}
              {inds.includes('ma20') && legend.ma20 && <Text size="xs" c="teal.6">MA20 {formatInt(legend.ma20)}</Text>}
              {inds.includes('ma60') && legend.ma60 && <Text size="xs" c="grape.6">MA60 {formatInt(legend.ma60)}</Text>}
              {inds.includes('bb') && legend.bb && <Text size="xs" c="cyan.6">BB {formatInt(legend.bb.lo)}~{formatInt(legend.bb.up)}</Text>}
            </Group>
          )}
          {chartOn ? <CandlePane code={code} tf={tf} len={Number(len)} inds={inds} avg={held?.avgPrice ?? null} onLegend={setLegend} /> : <Box h={520} />}
        </Stack>
      </Area>

      <div className="lg:col-span-2 2xl:col-span-1"><Area title="종목 요약" emptyText="요약 정보가 없습니다" skeleton={8} onRetry={() => setDemo('ready')}>
        <Stack gap="xs">
          <Group gap={6}><Text fw={700}>{s.name}</Text><Text size="xs" c="dimmed">{s.code}</Text></Group>
          <Group gap={4}><Badge color="gray">{s.market}</Badge><Badge color="indigo">{s.sector}</Badge></Group>
          <Text fz={24} fw={800} lh={1.1}><Delta value={s.change} text={formatKRW(s.price)} /></Text>
          <Text size="sm"><Delta value={s.change} text={formatSignedKRW(s.change)} /> <Delta value={s.changeRate} text={formatChangeRate(s.changeRate)} fw={700} /></Text>
          <SimpleGrid cols={2} spacing="xs">
            {([['시가', formatKRW(s.open)], ['고가', formatKRW(s.dayHigh)], ['저가', formatKRW(s.dayLow)], ['거래량', formatVolume(s.volume)], ['거래대금', formatKRWCompact(s.tradeAmount)], ['베타', s.beta.toFixed(2)]] as const).map(([k, v]) => (
              <div key={k}><Text size="xs" c="dimmed">{k}</Text><Text size="xs" fw={600}>{v}</Text></div>
            ))}
          </SimpleGrid>
          <div>
            <Group justify="space-between"><Text size="xs" c="dimmed">52주 {formatInt(s.low52)}</Text><Text size="xs" c="dimmed">{formatInt(s.high52)}</Text></Group>
            <RangeBar low={s.low52} high={s.high52} price={s.price} />
          </div>
          <Paper p="xs" bg="var(--mantine-color-default-hover)" withBorder={false}>
            <Group justify="space-between"><Text size="xs" c="dimmed">20일선 이격</Text><Text size="xs" fw={600}>{ma20Gap === null ? '-' : <Delta value={ma20Gap} text={formatChangeRate(ma20Gap)} />}</Text></Group>
            <Group justify="space-between"><Text size="xs" c="dimmed">볼린저 %B</Text><Text size="xs" fw={600}>{pctB === null ? '-' : formatPercent(pctB, 1)}</Text></Group>
          </Paper>
          {opStrategies.length > 0 && <Text size="xs">운영 전략: {opStrategies.map((x) => x.name).join(', ')}</Text>}
          {held && <Text size="xs">보유: {formatQty(held.qty)} · 평단 {formatKRW(held.avgPrice)} · <Delta value={held.pnl} text={formatSignedKRW(held.pnl)} /></Text>}
          <Button onClick={() => go('order', code)}>주문하기</Button>
        </Stack>
      </Area></div>
    </div>
  )
}
