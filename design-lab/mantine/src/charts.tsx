import type { ReactNode } from 'react'
import { LineChart } from '@mantine/charts'
import { Group, Paper, Text } from '@mantine/core'
import { getEquitySeries } from './shared/data'
import { formatChangeRate, formatKRW, formatKRWCompact } from './shared/format'

interface TipPayload { name?: unknown; value?: unknown; color?: unknown; payload?: unknown }

/** 올림 툴팁: 날짜 + 계열별 값 (계열마다 다른 단위 포맷) */
export function TipBox({ label, rows }: { label: ReactNode; rows: { name: string; color: string; text: string }[] }) {
  return (
    <Paper px="sm" py={6} shadow="md">
      <Text size="xs" fw={700} mb={4}>{label}</Text>
      {rows.map((r) => (
        <Group key={r.name} justify="space-between" gap="lg" wrap="nowrap">
          <Group gap={6} wrap="nowrap"><span style={{ width: 8, height: 8, borderRadius: 2, background: r.color, display: 'inline-block' }} /><Text size="xs">{r.name}</Text></Group>
          <Text size="xs" fw={600}>{r.text}</Text>
        </Group>
      ))}
    </Paper>
  )
}

export type EquityMode = 'equity' | 'return'

/** 평가금액(또는 누적수익률) + KOSPI 누적수익률. home=평가금액(좌)·KOSPI%(우), portfolio=두 선 모두 % */
export function EquityChart({ accountId, days, mode, h = 260, bench = true }: { accountId: string; days: number; mode: EquityMode; h?: number; bench?: boolean }) {
  const all = getEquitySeries(accountId)
  const rows = all.slice(-days)
  const base = rows[0]
  const data = rows.map((p) => ({
    date: p.date.slice(5),
    full: p.date,
    equity: p.equity,
    portfolio: Math.round((((p.equity / base.equity) - 1) * 100) * 100) / 100,
    kospi: Math.round((p.kospiCumReturn - base.kospiCumReturn) * 100) / 100,
  }))
  const equityMode = mode === 'equity'
  const allSeries = equityMode
    ? [{ name: 'equity', label: '평가금액', color: 'indigo.6' }, { name: 'kospi', label: 'KOSPI 누적수익률', color: 'orange.6', yAxisId: 'right' }]
    : [{ name: 'portfolio', label: '포트폴리오 누적수익률', color: 'indigo.6' }, { name: 'kospi', label: 'KOSPI 누적수익률', color: 'orange.6' }]
  const series = bench ? allSeries : allSeries.filter((x) => x.name !== 'kospi')
  const fmt = (name: string, v: number) => (name === 'equity' ? formatKRW(v) : formatChangeRate(v))
  return (
    <LineChart
      h={h} data={data} dataKey="date" series={series} curveType="linear" withDots={false} withLegend
      legendProps={{ verticalAlign: 'bottom', height: 28 }} withRightYAxis={equityMode && bench}
      yAxisProps={{ domain: ['auto', 'auto'], width: 64, tickFormatter: (v: number) => (equityMode ? formatKRWCompact(v) : `${v}%`) }}
      rightYAxisProps={{ domain: ['auto', 'auto'], width: 48, tickFormatter: (v: number) => `${v}%` }}
      tickLine="x" gridAxis="xy"
      tooltipProps={{
        content: ({ payload }: { payload?: readonly TipPayload[] }) => {
          if (!payload || payload.length === 0) return null
          const full = (payload[0].payload as { full?: string } | undefined)?.full
          const rowsOut = payload.map((p) => {
            const s = series.find((x) => x.name === p.name)
            return { name: s?.label ?? String(p.name), color: String(p.color), text: fmt(String(p.name), Number(p.value)) }
          })
          return <TipBox label={full} rows={rowsOut} />
        },
      }}
    />
  )
}
