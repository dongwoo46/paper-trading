import { useMemo, useState } from 'react'
import { tone } from './shared/format'
import type { ConnStatus, OrderStatus, Side, TradingMode } from './shared/data'

/** 한국식 색: 상승 red, 하락 blue (Mantine 팔레트 이름) */
export function toneColor(v: number): string {
  const t = tone(v)
  return t === 'up' ? 'red.6' : t === 'down' ? 'blue.6' : 'dimmed'
}
export const sideColor = (s: Side) => (s === 'BUY' ? 'red.6' : 'blue.6')
export const sideLabel = (s: Side) => (s === 'BUY' ? '매수' : '매도')
export const MODE_COLOR: Record<TradingMode, string> = { LOCAL: 'teal', KIS_PAPER: 'grape' }
export const STATUS_COLOR: Record<OrderStatus, string> = { PENDING: 'yellow', PARTIAL: 'orange', FILLED: 'gray', CANCELLED: 'dark', REJECTED: 'pink' }

/** 캔버스 차트용: Mantine 색 변수를 런타임에 해석 */
export function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--mantine-color-${name}`).trim()
}

export type Dir = 'asc' | 'desc'
export function useSort<T>(rows: T[], initKey: string, initDir: Dir, get: Record<string, (r: T) => number | string>) {
  const [key, setKey] = useState(initKey)
  const [dir, setDir] = useState<Dir>(initDir)
  const sorted = useMemo(() => {
    const f = get[key]
    const m = dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const x = f(a)
      const y = f(b)
      return (x < y ? -1 : x > y ? 1 : 0) * m
    })
  }, [rows, key, dir, get])
  const toggle = (k: string) => {
    if (k === key) setDir(dir === 'asc' ? 'desc' : 'asc')
    else { setKey(k); setDir('desc') }
  }
  return { sorted, key, dir, toggle }
}

/** 합계 행 구분: 위 굵은 선 + 연한 배경 */
export const TOTAL_ROW_STYLE = {
  background: 'var(--mantine-color-default-hover)',
  borderTop: '2px solid var(--mantine-color-default-border)',
  fontWeight: 700,
} as const

export const KIND_LABEL: Record<string, string> = {
  PRICE_BREAKOUT_BUY: '가격 돌파 매수', STOP_LOSS: '손절', TAKE_PROFIT: '익절', LOSS_RATE_SELL: '손실률 매도', MA_CROSS: '이동평균 교차',
}

export const CONN_COLOR: Record<ConnStatus, string> = { CONNECTED: 'green', DEGRADED: 'yellow', DISCONNECTED: 'red' }
