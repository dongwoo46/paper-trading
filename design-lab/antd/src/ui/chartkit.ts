import { useMemo } from 'react'
import type { Time, UTCTimestamp } from 'lightweight-charts'
import { useTones } from './ctx'

/** 일봉은 'YYYY-MM-DD' 그대로, 분봉은 UTC 타임스탬프로 변환(표시용 가상 시각) */
export function toTime(t: string): Time {
  if (t.length <= 10) return t
  const [d, hm] = t.split('T')
  const [y, m, dd] = d.split('-').map(Number)
  const [h, mi] = hm.split(':').map(Number)
  return (Date.UTC(y, m - 1, dd, h, mi) / 1000) as UTCTimestamp
}
export const timeKey = (t: Time) => (typeof t === 'object' ? `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}` : String(t))

export function useSeriesColors() {
  const { token, color } = useTones()
  return useMemo(() => ({
    text: token.colorTextSecondary, grid: token.colorSplit, border: token.colorBorderSecondary,
    up: color.up, down: color.down, primary: token.colorPrimary, warn: token.colorWarning, info: token.colorInfo, success: token.colorSuccess, purple: token.purple ?? token.colorPrimary, fill: token.colorFillTertiary,
  }), [token, color])
}
export type ChartColors = ReturnType<typeof useSeriesColors>

export function rgba(hex: string, a: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

// ───────── 지표 계산 ─────────
export function sma(closes: number[], n: number): (number | null)[] {
  return closes.map((_, i) => (i < n - 1 ? null : closes.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n))
}
export function bollinger(closes: number[], n = 20, k = 2) {
  const mid = sma(closes, n)
  return closes.map((_, i) => {
    const m = mid[i]
    if (m === null) return null
    const w = closes.slice(i - n + 1, i + 1)
    const sd = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / n)
    return { mid: m, upper: m + k * sd, lower: m - k * sd }
  })
}

