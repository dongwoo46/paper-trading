import { useMemo, useState } from 'react'
import { AreaChart, LineChart } from '@mantine/charts'
import {
  Badge, Box, Button, Center, Collapse, Group, Paper, Progress, RingProgress, ScrollArea, SegmentedControl, SimpleGrid, Stack, Table, Tabs, Text, Tooltip,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconDownload } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { TipBox } from '../charts'
import { Area, Delta, Kpi, KpiSkeleton, SortTh } from '../ui'
import { useSort } from '../uiUtil'
import { BACKTEST as B, type BacktestTrade } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatKRWCompact, formatPercent, formatRatio } from '../shared/format'

const RANGES = [{ value: '126', label: '6개월' }, { value: '252', label: '1년' }, { value: '9999', label: '전체' }]
const SIG_T = 2
const RISK_ROWS: { label: string; value: string; desc: string }[] = [
  { label: '샤프', value: formatRatio(B.riskMetrics.sharpe), desc: '변동성 한 단위당 초과수익' },
  { label: '소르티노', value: formatRatio(B.riskMetrics.sortino), desc: '하방 변동성 한 단위당 초과수익' },
  { label: '칼마', value: formatRatio(B.riskMetrics.calmar), desc: 'CAGR ÷ 최대낙폭' },
  { label: 'MDD(%)', value: formatPercent(B.riskMetrics.mdd), desc: '고점 대비 최대 하락폭' },
  { label: '연 변동성(%)', value: formatPercent(B.riskMetrics.volatility), desc: '일간 수익률 표준편차 연환산' },
  { label: '하방편차(%)', value: formatPercent(B.riskMetrics.downsideDeviation), desc: '목표 수익 미만 구간의 변동성' },
  { label: '일간 VaR 95%(%)', value: formatPercent(B.riskMetrics.var95), desc: '95% 신뢰수준 하루 최대 예상 손실률' },
]
const TRADE_GET: Record<string, (t: BacktestTrade) => number | string> = { pnlRate: (t) => t.pnlRate, holdDays: (t) => t.holdDays }

function heatBg(v: number | null, max: number): string | undefined {
  if (v === null || v === 0) return undefined
  const pct = Math.min(60, Math.round((Math.abs(v) / max) * 60) + 8)
  return `color-mix(in srgb, var(--mantine-color-${v > 0 ? 'red' : 'blue'}-6) ${pct}%, transparent)`
}

export default function BacktestScreen() {
  const { demo, setDemo } = useApp()
  if (demo === 'empty') {
    return (
      <Paper p="xl"><Center><Stack align="center" gap="xs"><Text c="dimmed" size="sm">실행된 백테스트가 없습니다</Text><Button onClick={() => setDemo('ready')}>백테스트 실행</Button></Stack></Center></Paper>
    )
  }
  return (
    <Tabs defaultValue="perf" keepMounted>
      <Tabs.List mb="sm">
        <Tabs.Tab value="perf">성과</Tabs.Tab><Tabs.Tab value="risk">위험·통계</Tabs.Tab><Tabs.Tab value="factor">팩터·설정</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="perf"><Performance /></Tabs.Panel>
      <Tabs.Panel value="risk"><RiskStats /></Tabs.Panel>
      <Tabs.Panel value="factor"><Factors /></Tabs.Panel>
    </Tabs>
  )
}

function Performance() {
  const { demo, setDemo } = useApp()
  const [range, setRange] = useState('9999')
  const s = B.summary
  const n = Number(range)
  const curve = B.curve.slice(-n)
  const dd = B.drawdown.slice(-n)
  const base = curve[0]
  const data = curve.map((p, i) => ({ date: p.date, strategy: p.strategy, benchmark: p.benchmark, drawdown: dd[i]?.drawdown ?? 0 }))
  const mddPoint = dd.reduce((m, p) => (p.drawdown < m.drawdown ? p : m), dd[0])
  const r = B.returns
  const maxAbs = Math.max(...B.heatmap.flatMap((h) => h.months.filter((x): x is number => x !== null).map(Math.abs)))
  const info: [string, string][] = [
    ['유니버스', s.universe], ['기간', `${s.period.from} ~ ${s.period.to}`], ['초기자본', formatKRW(s.initialCapital)], ['최종자본', formatKRW(s.finalCapital)],
    ['벤치마크', s.benchmark], ['리밸런싱', s.rebalance], ['비용 모델', s.feeModel],
  ]
  return (
    <Stack gap="sm">
      <Area title={s.name} note="백테스트 결과이며 승인 전 전략은 주문 불가" emptyText="" skeleton={3} extra={<Button variant="default" leftSection={<IconDownload size={14} />} onClick={() => notifications.show({ title: '리포트 내보내기', message: '데모에서는 동작하지 않습니다.' })}>리포트 내보내기</Button>}>
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
          {info.map(([k, v]) => <div key={k}><Text size="xs" c="dimmed">{k}</Text><Text size="xs" fw={600}>{v}</Text></div>)}
        </SimpleGrid>
      </Area>

      <SimpleGrid cols={{ base: 2, sm: 3, xl: 6 }} spacing="sm">
        {demo === 'loading' ? Array.from({ length: 6 }, (_, i) => <KpiSkeleton key={i} />) : (
          <>
            <Kpi label="총수익률" value={<Delta value={r.total} text={formatChangeRate(r.total)} />} />
            <Kpi label="CAGR" value={<Delta value={r.cagr} text={formatChangeRate(r.cagr)} />} />
            <Kpi label="벤치마크 수익률" value={<Delta value={r.benchmarkTotal} text={formatChangeRate(r.benchmarkTotal)} />} />
            <Kpi label="초과수익" value={<Delta value={r.excess} text={formatChangeRate(r.excess)} />} />
            <Kpi label="알파(연, %)" value={<Delta value={r.alpha} text={formatChangeRate(r.alpha)} />} />
            <Kpi label="베타" value={formatRatio(r.beta)} />
          </>
        )}
      </SimpleGrid>

      <Area title="누적 성과 · 드로다운" emptyText="누적 성과 데이터가 없습니다" skeleton={10} onRetry={() => setDemo('ready')}
        extra={<SegmentedControl value={range} onChange={setRange} data={RANGES} />}>
        <Text size="xs" c="dimmed" mb={4}>누적수익 곡선 (전략 vs {s.benchmark})</Text>
        <LineChart
          h={260} data={data} dataKey="date" curveType="linear" withDots={false} withLegend legendProps={{ verticalAlign: 'top', height: 24 }}
          series={[{ name: 'strategy', label: '전략', color: 'indigo.6' }, { name: 'benchmark', label: s.benchmark, color: 'gray.6' }]}
          yAxisProps={{ domain: ['auto', 'auto'], width: 64, tickFormatter: (v: number) => formatKRWCompact(v) }} xAxisProps={{ minTickGap: 48, hide: true }}
          tooltipProps={{
            content: ({ payload, label }: { payload?: readonly { name?: unknown; value?: unknown; color?: unknown }[]; label?: unknown }) => {
              if (!payload || payload.length === 0) return null
              const [a, b] = [Number(payload.find((p) => p.name === 'strategy')?.value), Number(payload.find((p) => p.name === 'benchmark')?.value)]
              return <TipBox label={String(label)} rows={[
                { name: '전략', color: 'var(--mantine-color-indigo-6)', text: formatKRW(a) }, { name: s.benchmark, color: 'var(--mantine-color-gray-6)', text: formatKRW(b) }, { name: '차이', color: 'transparent', text: formatKRW(a - b) },
              ]} />
            },
          }}
          referenceLines={[{ y: base.strategy, color: 'gray.4', label: '시작' }]}
        />
        <Group justify="space-between" mt="sm" mb={4}><Text size="xs" c="dimmed">드로다운 (최대낙폭 {formatPercent(mddPoint.drawdown)} · {mddPoint.date})</Text><Badge color="blue">MDD {formatPercent(B.riskMetrics.mdd)}</Badge></Group>
        <AreaChart
          h={150} data={data} dataKey="date" curveType="linear" withDots={false}
          series={[{ name: 'drawdown', label: '드로다운(%)', color: 'blue.6' }]}
          yAxisProps={{ width: 64, domain: ['auto', 0], tickFormatter: (v: number) => `${v}%` }} xAxisProps={{ minTickGap: 56 }}
          valueFormatter={(v) => formatPercent(v)}
          referenceLines={[{ x: mddPoint.date, color: 'red.6', label: { value: `MDD ${formatPercent(mddPoint.drawdown)}`, position: 'insideTopRight' } }]}
        />
      </Area>

      <Area title="월별 수익률 히트맵" flush emptyText="월별 수익률 데이터가 없습니다" skeleton={5} onRetry={() => setDemo('ready')}
        extra={<Group gap={6}><Text size="xs" c="dimmed">작음</Text>{[10, 25, 40, 60].map((p) => <Box key={p} w={14} h={10} style={{ background: `color-mix(in srgb, var(--mantine-color-red-6) ${p}%, transparent)` }} />)}<Text size="xs" c="dimmed">큼 (수익) · 파랑=손실</Text></Group>}>
        <Table.ScrollContainer minWidth={820}>
          <Table highlightOnHover={false}>
            <Table.Thead><Table.Tr><Table.Th>연도</Table.Th>{Array.from({ length: 12 }, (_, i) => <Table.Th key={i} ta="right">{i + 1}월</Table.Th>)}<Table.Th ta="right">연간</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {B.heatmap.map((h) => (
                <Table.Tr key={h.year}>
                  <Table.Td fw={700}>{h.year}</Table.Td>
                  {h.months.map((m, i) => (
                    <Table.Td key={i} ta="right" bg={heatBg(m, maxAbs)}>{m === null ? '-' : <Delta value={m} text={m.toFixed(2)} />}</Table.Td>
                  ))}
                  <Table.Td ta="right" fw={700} style={{ borderInlineStart: '2px solid var(--mantine-color-default-border)' }}><Delta value={h.total} text={h.total.toFixed(2)} /></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Area>
    </Stack>
  )
}

function RiskStats() {
  const { setDemo } = useApp()
  const t = B.tradeStats
  const [open, setOpen] = useState(false)
  const [res, setRes] = useState('all')
  const filtered = useMemo(() => B.trades.filter((x) => res === 'all' || (res === 'win' ? x.pnlRate > 0 : x.pnlRate <= 0)), [res])
  const { sorted, key, dir, toggle } = useSort(filtered, 'pnlRate', 'desc', TRADE_GET)
  const cards: { label: string; value: string; tone?: number }[] = [
    { label: '거래 수', value: `${formatInt(t.count)}회` }, { label: '승률', value: formatPercent(t.winRate) }, { label: '손익비', value: formatRatio(t.payoffRatio) },
    { label: '프로핏 팩터', value: formatRatio(t.profitFactor) }, { label: '평균 수익', value: formatChangeRate(t.avgWin), tone: 1 }, { label: '평균 손실', value: formatChangeRate(t.avgLoss), tone: -1 },
    { label: '평균 보유일', value: `${t.avgHoldDays.toFixed(1)}일` }, { label: '최대 수익', value: formatChangeRate(t.maxWin), tone: 1 }, { label: '최대 손실', value: formatChangeRate(t.maxLoss), tone: -1 },
    { label: '최대 연속 손실', value: `${t.maxConsecutiveLosses}회` },
  ]
  return (
    <Stack gap="sm">
      <Area title="거래 통계" emptyText="거래 통계가 없습니다" skeleton={4} onRetry={() => setDemo('ready')}>
        <Group align="flex-start" gap="lg" wrap="wrap">
          <RingProgress size={96} thickness={12} sections={[{ value: t.winRate, color: 'red' }, { value: 100 - t.winRate, color: 'blue' }]}
            label={<Text ta="center" size="xs" fw={700}>승률<br />{formatPercent(t.winRate, 1)}</Text>} />
          <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="sm" style={{ flex: 1, minWidth: 280 }}>
            {cards.map((c) => (
              <Paper key={c.label} p="xs"><Text size="xs" c="dimmed">{c.label}</Text><Text fw={700} size="sm">{c.tone ? <Delta value={c.tone} text={c.value} /> : c.value}</Text></Paper>
            ))}
          </SimpleGrid>
        </Group>
        <Text size="xs" c="dimmed" mt="sm" mb={2}>승/패 분포</Text>
        <Progress.Root size="lg"><Tooltip label={`승 ${formatPercent(t.winRate)}`}><Progress.Section value={t.winRate} color="red"><Progress.Label>승 {t.winRate.toFixed(0)}%</Progress.Label></Progress.Section></Tooltip>
          <Tooltip label={`패 ${formatPercent(100 - t.winRate)}`}><Progress.Section value={100 - t.winRate} color="blue"><Progress.Label>패 {(100 - t.winRate).toFixed(0)}%</Progress.Label></Progress.Section></Tooltip></Progress.Root>
      </Area>

      <Area title="위험 지표" flush emptyText="위험 지표가 없습니다" onRetry={() => setDemo('ready')}>
        <Table>
          <Table.Thead><Table.Tr><Table.Th>항목</Table.Th><Table.Th ta="right">값</Table.Th><Table.Th>설명</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>{RISK_ROWS.map((r) => <Table.Tr key={r.label}><Table.Td fw={600}>{r.label}</Table.Td><Table.Td ta="right">{r.value}</Table.Td><Table.Td c="dimmed">{r.desc}</Table.Td></Table.Tr>)}</Table.Tbody>
        </Table>
      </Area>

      <Area title={`개별 거래 ${formatInt(B.trades.length)}건`} flush emptyText="거래 내역이 없습니다" onRetry={() => setDemo('ready')}
        extra={<Button variant="default" onClick={() => setOpen((o) => !o)}>{open ? '접기' : '펼치기'}</Button>}>
        <Collapse expanded={open}>
          <Group p="sm"><SegmentedControl value={res} onChange={setRes} data={[{ value: 'all', label: '전체' }, { value: 'win', label: '승' }, { value: 'lose', label: '패' }]} /><Text size="xs" c="dimmed">{formatInt(sorted.length)}건</Text></Group>
          <ScrollArea h={340}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th ta="right">번호</Table.Th><Table.Th>종목</Table.Th><Table.Th>진입일</Table.Th><Table.Th>청산일</Table.Th>
                <SortTh label="보유일" k="holdDays" sortKey={key} dir={dir} onSort={toggle} /><SortTh label="수익률(%)" k="pnlRate" sortKey={key} dir={dir} onSort={toggle} /></Table.Tr></Table.Thead>
              <Table.Tbody>{sorted.map((x) => (
                <Table.Tr key={x.id}><Table.Td ta="right">{x.id}</Table.Td><Table.Td>{x.name}</Table.Td><Table.Td>{x.entryDate}</Table.Td><Table.Td>{x.exitDate}</Table.Td>
                  <Table.Td ta="right">{x.holdDays}</Table.Td><Table.Td ta="right"><Delta value={x.pnlRate} text={formatChangeRate(x.pnlRate)} /></Table.Td></Table.Tr>))}</Table.Tbody>
            </Table>
          </ScrollArea>
        </Collapse>
      </Area>
    </Stack>
  )
}

function Factors() {
  const { setDemo } = useApp()
  const maxExp = Math.max(...B.factors.map((f) => Math.abs(f.exposure)))
  return (
    <Stack gap="sm">
      <Area title="팩터 노출" flush emptyText="팩터 노출 데이터가 없습니다" onRetry={() => setDemo('ready')}>
        <Table>
          <Table.Thead><Table.Tr><Table.Th>팩터</Table.Th><Table.Th ta="right">노출도</Table.Th><Table.Th w={180}>노출 막대</Table.Th><Table.Th ta="right">t값</Table.Th><Table.Th ta="right">기여(%p)</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>
            {B.factors.map((f) => {
              const w = (Math.abs(f.exposure) / maxExp) * 50
              return (
                <Table.Tr key={f.factor}>
                  <Table.Td fw={600}>{f.factor}</Table.Td>
                  <Table.Td ta="right"><Delta value={f.exposure} text={`${f.exposure > 0 ? '+' : ''}${f.exposure.toFixed(2)}`} /></Table.Td>
                  <Table.Td>
                    <Box pos="relative" h={10} style={{ background: 'var(--mantine-color-default-hover)', borderRadius: 2 }}>
                      <Box pos="absolute" top={0} bottom={0} left="50%" w={1} bg="var(--mantine-color-default-border)" />
                      <Box pos="absolute" top={0} bottom={0} bg={f.exposure >= 0 ? 'var(--mantine-color-red-6)' : 'var(--mantine-color-blue-6)'} style={f.exposure >= 0 ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }} />
                    </Box>
                  </Table.Td>
                  <Table.Td ta="right">{f.tStat.toFixed(1)} {Math.abs(f.tStat) >= SIG_T && <Badge color="indigo" size="xs" ml={4}>유의</Badge>}</Table.Td>
                  <Table.Td ta="right"><Delta value={f.contribution} text={`${f.contribution > 0 ? '+' : ''}${f.contribution.toFixed(1)}`} /></Table.Td>
                </Table.Tr>
              )
            })}
          </Table.Tbody>
        </Table>
      </Area>
      <Area title="파라미터" flush emptyText="파라미터가 없습니다" onRetry={() => setDemo('ready')}>
        <Table.ScrollContainer minWidth={560}>
          <Table>
            <Table.Thead><Table.Tr><Table.Th>이름</Table.Th><Table.Th ta="right">값</Table.Th><Table.Th ta="right">범위</Table.Th><Table.Th>설명</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>{B.params.map((p) => <Table.Tr key={p.name}><Table.Td fw={600}>{p.name}</Table.Td><Table.Td ta="right">{p.value}</Table.Td><Table.Td ta="right">{p.range}</Table.Td><Table.Td c="dimmed">{p.description}</Table.Td></Table.Tr>)}</Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Area>
    </Stack>
  )
}
