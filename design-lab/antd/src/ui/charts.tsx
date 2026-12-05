import { useEffect, useRef, useState } from 'react'
import { Typography } from 'antd'
import { AreaSeries, CandlestickSeries, ColorType, HistogramSeries, LineSeries, createChart, createSeriesMarkers, type IChartApi, type ISeriesApi, type SeriesType } from 'lightweight-charts'
import type { Candle } from '../shared/data'
import { bollinger, rgba, sma, timeKey, toTime, useSeriesColors, type ChartColors } from './chartkit'

function baseOptions(c: ChartColors, height: number, left = false) {
  return {
    height, autoSize: true,
    layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: c.text, fontSize: 12, attributionLogo: false },
    grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
    rightPriceScale: { borderVisible: false, minimumWidth: 76 },
    leftPriceScale: { visible: left, borderVisible: false, minimumWidth: 60 },
    timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false },
    crosshair: { vertLine: { labelBackgroundColor: c.primary }, horzLine: { labelBackgroundColor: c.primary } },
  }
}

export interface SeriesDef {
  name: string
  color: string
  data: { time: string; value: number }[]
  kind?: 'line' | 'area'
  scale?: 'left' | 'right'
  fmt: (v: number) => string
  marker?: { time: string; text: string }
  /** 0 이하 영역(드로다운)처럼 선 위쪽을 채울 때 */
  invert?: boolean
  /** 선은 숨기고 십자선 값만 표시(차이 값 등) */
  ghost?: boolean
  dashed?: boolean
}

/** 라인/영역 다중 시리즈 + 범례 + 십자선 값 헤더 */
export function MultiLine({ series, height = 260 }: { series: SeriesDef[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const c = useSeriesColors()
  const [hover, setHover] = useState<{ date: string; vals: Record<string, string> } | null>(null)
  useEffect(() => {
    if (!ref.current) return
    const chart = createChart(ref.current, baseOptions(c, height, series.some((s) => s.scale === 'left')))
    const made: { def: SeriesDef; api: ISeriesApi<SeriesType> }[] = series.map((s) => {
      const priceScaleId = s.scale === 'left' ? 'left' : 'right'
      const data = s.data.map((d) => ({ time: toTime(d.time), value: d.value }))
      const api: ISeriesApi<SeriesType> = s.ghost
        ? chart.addSeries(LineSeries, { lineVisible: false, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, priceScaleId: 'ghost', priceFormat: { type: 'custom', formatter: s.fmt } })
        : s.kind === 'area'
        ? chart.addSeries(AreaSeries, { lineColor: s.color, topColor: s.invert ? rgba(s.color, 0) : rgba(s.color, 0.25), bottomColor: s.invert ? rgba(s.color, 0.25) : rgba(s.color, 0), lineWidth: 2, priceScaleId, priceFormat: { type: 'custom', formatter: s.fmt }, invertFilledArea: !!s.invert })
        : chart.addSeries(LineSeries, { color: s.color, lineWidth: 2, lineStyle: s.dashed ? 2 : 0, priceScaleId, priceFormat: { type: 'custom', formatter: s.fmt } })
      api.setData(data)
      if (s.marker) {
        createSeriesMarkers(api, [{ time: toTime(s.marker.time), position: 'belowBar', shape: 'arrowUp', color: s.color, text: s.marker.text }])
      }
      return { def: s, api }
    })
    if (series.some((x) => x.ghost)) chart.priceScale('ghost').applyOptions({ visible: false })
    chart.timeScale().fitContent()
    chart.subscribeCrosshairMove((p) => {
      if (!p.time) { setHover(null); return }
      const vals: Record<string, string> = {}
      made.forEach(({ def, api }) => {
        const d = p.seriesData.get(api) as { value?: number } | undefined
        if (d?.value !== undefined) vals[def.name] = def.fmt(d.value)
      })
      setHover({ date: timeKey(p.time), vals })
    })
    return () => chart.remove()
  }, [series, height, c])
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-1 text-xs">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1">
            {!s.ghost && <i style={{ background: s.dashed ? 'transparent' : s.color, borderTop: s.dashed ? `3px dashed ${s.color}` : undefined, width: 12, height: 3, display: 'inline-block' }} />}
            <Typography.Text type="secondary">{s.name}</Typography.Text>
            {hover?.vals[s.name] && <Typography.Text strong>{hover.vals[s.name]}</Typography.Text>}
          </span>
        ))}
        {hover && <Typography.Text type="secondary" className="ml-auto">{hover.date}</Typography.Text>}
      </div>
      <div ref={ref} style={{ height }} />
    </div>
  )
}

export type Indicator = 'MA5' | 'MA20' | 'MA60' | 'BB'
export interface CandleHover { time: string; o: number; h: number; l: number; c: number; v: number; ind: Record<string, number> }

export function CandleChart({ candles, indicators, onHover, visible, avgPrice, height = 460 }: { candles: Candle[]; indicators: Indicator[]; onHover: (h: CandleHover | null) => void; visible?: number; avgPrice?: number; height?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const c = useSeriesColors()
  const ind = indicators.join(',')
  useEffect(() => {
    if (!ref.current || candles.length === 0) return
    const chart: IChartApi = createChart(ref.current, baseOptions(c, height))
    const cs = chart.addSeries(CandlestickSeries, { upColor: c.up, downColor: c.down, borderVisible: false, wickUpColor: c.up, wickDownColor: c.down, priceFormat: { type: 'price', precision: 0, minMove: 1 } })
    cs.setData(candles.map((k) => ({ time: toTime(k.time), open: k.open, high: k.high, low: k.low, close: k.close })))
    const last = candles[candles.length - 1]
    cs.createPriceLine({ price: last.close, color: last.close >= candles[Math.max(0, candles.length - 2)].close ? c.up : c.down, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '현재' })
    if (avgPrice) cs.createPriceLine({ price: avgPrice, color: c.warn, lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: '평단' })
    const vol = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol' }, 1)
    vol.setData(candles.map((k) => ({ time: toTime(k.time), value: k.volume, color: k.close >= k.open ? c.up : c.down })))
    chart.panes()[1]?.setHeight(Math.round(height * 0.22))
    const closes = candles.map((k) => k.close)
    const lines: { key: string; api: ISeriesApi<SeriesType>; vals: (number | null)[] }[] = []
    const addLine = (key: string, vals: (number | null)[], color: string, dash = false) => {
      const api = chart.addSeries(LineSeries, { color, lineWidth: 1, lineStyle: dash ? 2 : 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
      api.setData(vals.flatMap((v, i) => (v === null ? [] : [{ time: toTime(candles[i].time), value: v }])))
      lines.push({ key, api, vals })
    }
    const maColors: Record<string, string> = { MA5: c.warn, MA20: c.purple, MA60: c.success }
    ;([5, 20, 60] as const).forEach((n) => { if (indicators.includes(`MA${n}` as Indicator)) addLine(`MA${n}`, sma(closes, n), maColors[`MA${n}`]) })
    if (indicators.includes('BB')) {
      const bb = bollinger(closes)
      addLine('BB상단', bb.map((b) => b?.upper ?? null), c.info, true)
      addLine('BB중심', bb.map((b) => b?.mid ?? null), c.info)
      addLine('BB하단', bb.map((b) => b?.lower ?? null), c.info, true)
    }
    if (visible && visible < candles.length) chart.timeScale().setVisibleLogicalRange({ from: candles.length - visible, to: candles.length })
    else chart.timeScale().fitContent()
    const idx = new Map(candles.map((k, i) => [timeKey(toTime(k.time)), i]))
    chart.subscribeCrosshairMove((p) => {
      if (!p.time) { onHover(null); return }
      const i = idx.get(timeKey(p.time))
      if (i === undefined) { onHover(null); return }
      const k = candles[i]
      const iv: Record<string, number> = {}
      lines.forEach((l) => { const v = l.vals[i]; if (v !== null) iv[l.key] = Math.round(v) })
      onHover({ time: k.time, o: k.open, h: k.high, l: k.low, c: k.close, v: k.volume, ind: iv })
    })
    return () => chart.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, ind, c, height, visible, avgPrice])
  return <div ref={ref} style={{ height }} />
}
