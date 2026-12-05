import { useEffect, useRef, useState } from 'react'
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/Stack'
import type { Candle } from '../shared/data'
import { formatInt } from '../shared/format'
import { useApp } from './app-context'

/** 토큰 이름 -> 실제 색(rgb). light-dark() 토큰을 요소의 computed color로 풀어 차트 라이브러리에 넘긴다. */
function token(el: HTMLElement, name: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${name})`
  probe.style.position = 'absolute'
  probe.style.visibility = 'hidden'
  el.appendChild(probe)
  const c = getComputedStyle(probe).color
  el.removeChild(probe)
  return c
}

export const TOKENS = {
  up: '--color-error',
  down: '--color-info',
  text: '--color-text-secondary',
  grid: '--color-border',
  data: ['--color-data-categorical-blue', '--color-data-categorical-orange', '--color-data-categorical-purple', '--color-data-categorical-teal'],
}

export function toTime(t: string): Time {
  if (t.length === 10) return t
  const [d, hm] = t.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, mi] = hm.split(':').map(Number)
  return (Date.UTC(y, m - 1, day, h, mi) / 1000) as UTCTimestamp
}

function baseOptions(el: HTMLElement, height: number) {
  return {
    height,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: token(el, TOKENS.text),
      panes: { separatorColor: token(el, TOKENS.grid) },
    },
    grid: { vertLines: { color: token(el, TOKENS.grid) }, horzLines: { color: token(el, TOKENS.grid) } },
    rightPriceScale: { borderColor: token(el, TOKENS.grid) },
    timeScale: { borderColor: token(el, TOKENS.grid), timeVisible: true, secondsVisible: false },
    crosshair: { mode: CrosshairMode.Normal },
    localization: { priceFormatter: (p: number) => formatInt(p) },
  }
}

function useResize(chart: IChartApi | null, el: HTMLDivElement | null) {
  useEffect(() => {
    if (!chart || !el) return
    const ro = new ResizeObserver(() => chart.applyOptions({ width: el.clientWidth }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [chart, el])
}

/* ───────── 캔들 + 거래량 + 지표 ───────── */

export interface Overlay {
  id: string
  name: string
  color: string
  values: (number | null)[]
}

export interface Hover {
  candle: Candle
  overlays: { name: string; value: number | null }[]
}

export function PriceChart({
  candles,
  overlays,
  onHover,
  avgPrice,
  height = 520,
}: {
  avgPrice?: number
  candles: Candle[]
  overlays: Overlay[]
  onHover: (h: Hover | null) => void
  height?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { mode } = useApp()
  const [chart, setChart] = useState<IChartApi | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const up = token(el, TOKENS.up)
    const down = token(el, TOKENS.down)
    const c = createChart(el, baseOptions(el, height))
    const cs = c.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      borderUpColor: up,
      borderDownColor: down,
      wickUpColor: up,
      wickDownColor: down,
    })
    cs.setData(candles.map((k) => ({ time: toTime(k.time), open: k.open, high: k.high, low: k.low, close: k.close })))
    const last = candles[candles.length - 1]
    if (last) {
      cs.createPriceLine({
        price: last.close,
        color: last.close >= last.open ? up : down,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '현재가',
      })
    }
    if (avgPrice) cs.createPriceLine({ price: avgPrice, color: token(el, '--color-data-categorical-purple'), lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: true, title: '평단' })
    const vol = c.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }, 1)
    vol.setData(
      candles.map((k) => ({ time: toTime(k.time), value: k.volume, color: k.close >= k.open ? up : down })),
    )
    c.panes()[1]?.setHeight(Math.round(height * 0.22))
    overlays.forEach((o) => {
      const s = c.addSeries(LineSeries, {
        color: token(el, o.color),
        lineWidth: o.id.startsWith('bb') ? 1 : 2,
        lineStyle: o.id.startsWith('bb') ? LineStyle.Dotted : LineStyle.Solid,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      })
      const data: { time: Time; value: number }[] = []
      o.values.forEach((v, i) => {
        if (v !== null) data.push({ time: toTime(candles[i].time), value: v })
      })
      s.setData(data)
    })
    const idx = new Map<string, number>()
    candles.forEach((k, i) => idx.set(String(toTime(k.time)), i))
    c.subscribeCrosshairMove((p) => {
      if (!p.time) return onHover(null)
      const i = idx.get(String(p.time))
      if (i === undefined) return onHover(null)
      onHover({ candle: candles[i], overlays: overlays.map((o) => ({ name: o.name, value: o.values[i] })) })
    })
    c.timeScale().fitContent()
    setChart(c)
    return () => {
      c.remove()
      setChart(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, overlays, height, mode, avgPrice])
  useResize(chart, ref.current)
  return <div ref={ref} className="w-full" />
}

/* ───────── 선/영역 차트 ───────── */

export interface LineSpec {
  id: string
  name: string
  color: string
  data: { time: string; value: number }[]
  scale?: 'left' | 'right'
  area?: boolean
  dashed?: boolean
  format?: (v: number) => string
}
export interface LineHover {
  time: string
  values: { name: string; value: number; text: string; color: string }[]
}

export function LineChart({
  lines,
  height = 280,
  onHover,
  markers,
}: {
  lines: LineSpec[]
  height?: number
  onHover?: (h: LineHover | null) => void
  markers?: { time: string; text: string }[]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { mode } = useApp()
  const [chart, setChart] = useState<IChartApi | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const c = createChart(el, {
      ...baseOptions(el, height),
      leftPriceScale: { visible: lines.some((l) => l.scale === 'left'), borderColor: token(el, TOKENS.grid) },
      localization: { priceFormatter: (p: number) => p.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) },
    })
    const colors = new Map<string, string>()
    const series = lines.map((l) => {
      const col = token(el, l.color)
      colors.set(l.id, col)
      const common = {
        priceScaleId: l.scale ?? 'right',
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat: l.format ? ({ type: 'custom', formatter: l.format } as const) : undefined,
      }
      const s = l.area
        ? c.addSeries(AreaSeries, { ...common, lineColor: col, topColor: col, bottomColor: 'transparent', lineWidth: 2 })
        : c.addSeries(LineSeries, { ...common, color: col, lineWidth: 2, lineStyle: l.dashed ? LineStyle.Dashed : LineStyle.Solid })
      s.setData(l.data.map((d) => ({ time: toTime(d.time), value: d.value })))
      return s
    })
    if (markers && series[0]) {
      createSeriesMarkers(
        series[0],
        markers.map((m) => ({ time: toTime(m.time), position: 'belowBar' as const, shape: 'circle' as const, color: token(el, TOKENS.up), text: m.text })),
      )
    }
    c.subscribeCrosshairMove((p) => {
      if (!onHover) return
      if (!p.time) return onHover(null)
      const values = lines.flatMap((l, i) => {
        const d = p.seriesData.get(series[i]) as { value?: number } | undefined
        if (!d || d.value === undefined) return []
        return [{ name: l.name, value: d.value, text: l.format ? l.format(d.value) : String(d.value), color: colors.get(l.id) ?? '' }]
      })
      const time = typeof p.time === 'string' ? p.time : new Date((p.time as number) * 1000).toISOString().slice(0, 16).replace('T', ' ')
      onHover({ time, values })
    })
    c.timeScale().fitContent()
    setChart(c)
    return () => {
      c.remove()
      setChart(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, height, mode, markers])
  useResize(chart, ref.current)
  return <div ref={ref} className="w-full" />
}

/** 범례(색 점은 StatusDot 대신 차트 토큰 색을 inline background로 쓰지 않고 텍스트 범례만) */
export function Legend({ items }: { items: { name: string; token: string }[] }) {
  return (
    <HStack gap={3} wrap="wrap">
      {items.map((it) => (
        <HStack key={it.name} gap={1} vAlign="center">
          <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: `var(${it.token})` }} />
          <Text type="supporting">{it.name}</Text>
        </HStack>
      ))}
    </HStack>
  )
}

export function HoverLine({ hover }: { hover: LineHover | null }) {
  if (!hover) return <Text type="supporting">차트에 마우스를 올리면 날짜와 값이 표시됩니다</Text>
  return (
    <HStack gap={3} wrap="wrap">
      <Text weight="semibold">{hover.time}</Text>
      {hover.values.map((v) => (
        <Text key={v.name} type="supporting">
          {v.name} <span className="tabular-nums">{v.text}</span>
        </Text>
      ))}
    </HStack>
  )
}
