import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { CandlestickSeries, createChart, CrosshairMode, HistogramSeries, LineSeries, LineStyle, type Time, type UTCTimestamp } from 'lightweight-charts'
import type { Candle } from '@/shared/data'

/** CSS 변수(oklch 등) → lightweight-charts가 읽을 수 있는 rgba 문자열 */
function tokenColor(token: string, alpha?: number): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  document.body.appendChild(probe)
  const computed = getComputedStyle(probe).color
  probe.remove()
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = computed
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return `rgba(${r},${g},${b},${alpha ?? (a / 255).toFixed(3)})`
}

function toTime(t: string): Time {
  if (t.length <= 10) return t
  const [d, tm] = t.split('T')
  const [y, mo, da] = d.split('-').map(Number)
  const [h, mi, s] = tm.split(':').map(Number)
  return (Date.UTC(y, mo - 1, da, h, mi, s || 0) / 1000) as UTCTimestamp
}

export interface OverlayLine {
  key: string
  token: string
  values: (number | null)[]
  dashed?: boolean
}

interface Props {
  candles: Candle[]
  overlays: OverlayLine[]
  intraday: boolean
  /** 선택 계좌 보유 종목의 평균단가(라벨 «평단») */
  avgPrice?: number | null
  onHover: (index: number | null) => void
}

export function CandlePane({ candles, overlays, intraday, avgPrice, onHover }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const el = ref.current
    if (!el || candles.length === 0) return
    const chart = createChart(el, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: tokenColor('--muted-foreground'), panes: { separatorColor: tokenColor('--border') } },
      grid: { vertLines: { color: tokenColor('--border', 0.4) }, horzLines: { color: tokenColor('--border', 0.4) } },
      rightPriceScale: { borderColor: tokenColor('--border') },
      timeScale: { borderColor: tokenColor('--border'), timeVisible: intraday },
      crosshair: { mode: CrosshairMode.Normal },
      localization: { priceFormatter: (p: number) => Math.round(p).toLocaleString('en-US') },
    })
    const up = tokenColor('--up')
    const down = tokenColor('--down')
    const times = candles.map((c) => toTime(c.time))

    const price = chart.addSeries(CandlestickSeries, { upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down, priceLineVisible: false })
    price.setData(candles.map((c, i) => ({ time: times[i], open: c.open, high: c.high, low: c.low, close: c.close })))
    const last = candles[candles.length - 1]
    price.createPriceLine({ price: last.close, color: last.close >= last.open ? up : down, lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: '' })

    if (avgPrice) price.createPriceLine({ price: avgPrice, color: tokenColor('--foreground'), lineStyle: LineStyle.Dotted, lineWidth: 1, axisLabelVisible: true, title: '평단' })

    overlays.forEach((o) => {
      const s = chart.addSeries(LineSeries, { color: tokenColor(o.token), lineWidth: 1, lineStyle: o.dashed ? LineStyle.Dashed : LineStyle.Solid, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
      s.setData(o.values.flatMap((v, i) => (v === null ? [] : [{ time: times[i], value: v }])))
    })

    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }, 1)
    volume.setData(candles.map((c, i) => ({ time: times[i], value: c.volume, color: c.close >= c.open ? tokenColor('--up', 0.5) : tokenColor('--down', 0.5) })))
    chart.panes()[1]?.setHeight(110)

    const index = new Map(times.map((t, i) => [String(t), i]))
    chart.subscribeCrosshairMove((p) => onHover(p.time === undefined ? null : (index.get(String(p.time)) ?? null)))
    chart.timeScale().fitContent()
    return () => chart.remove()
  }, [candles, overlays, intraday, avgPrice, onHover, resolvedTheme])

  return <div ref={ref} className="h-[28rem] w-full" />
}
