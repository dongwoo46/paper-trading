import { useMemo, useState } from 'react'
import { LineChart } from '@mantine/charts'
import { Alert, Badge, Button, Chip, Collapse, Group, Paper, SegmentedControl, SimpleGrid, Stack, Table, Text } from '@mantine/core'
import { IconInfoCircle, IconStar } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { TipBox } from '../charts'
import { Area, ApprovalBadge, Delta, ModeBadge, OrderableBadge, SortTh } from '../ui'
import { useSort } from '../uiUtil'
import { BASELINE_PERF, CLONE_ACCOUNTS, getComparisonRows, STRATEGY_PERFORMANCE, type ComparisonRow } from '../shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatRatio } from '../shared/format'

const BASE_ID = BASELINE_PERF.id
const LINE_COLORS = ['indigo.6', 'teal.6', 'orange.6', 'grape.6']
const GET: Record<string, (r: ComparisonRow) => number> = {
  cumReturn: (r) => r.cumReturn, excess: (r) => r.excess, mdd: (r) => r.mdd, sharpe: (r) => r.sharpe, winRate: (r) => r.winRate, payoffRatio: (r) => r.payoffRatio,
}
const clone = (id: string) => CLONE_ACCOUNTS.find((c) => c.id === id)
const kindLabel = (r: ComparisonRow) => (r.kind === 'BASELINE' ? 'baseline' : clone(r.id)?.sourceType === 'MINE' ? '내 전략' : '타인 전략 복제')

export default function CompareScreen() {
  const { demo, setDemo, strategies } = useApp()
  const [sel, setSel] = useState<string[]>([BASE_ID, ...CLONE_ACCOUNTS.map((c) => c.id)])
  const [range, setRange] = useState('63')
  const [open, setOpen] = useState(false)
  const all = useMemo(() => getComparisonRows(), [])
  const picked = all.filter((r) => sel.includes(r.id))
  const body = picked.filter((r) => r.id !== BASE_ID)
  const base = all.find((r) => r.id === BASE_ID)!
  const { sorted, key, dir, toggle } = useSort(body, 'cumReturn', 'desc', GET)
  const th = { sortKey: key, dir, onSort: toggle }
  const rows = [base, ...sorted]
  const best = (k: keyof typeof GET, pool: ComparisonRow[]) => Math.max(...pool.map((r) => GET[k](r)))
  const bestVals: Record<string, number> = { cumReturn: best('cumReturn', picked), excess: best('excess', picked), mdd: best('mdd', picked), sharpe: best('sharpe', picked), winRate: best('winRate', body.length ? body : picked), payoffRatio: best('payoffRatio', body.length ? body : picked) }
  const isBest = (r: ComparisonRow, k: string) => GET[k](r) === bestVals[k] && !(r.id === BASE_ID && (k === 'winRate' || k === 'payoffRatio'))
  const cell = (r: ComparisonRow, k: string, node: React.ReactNode) => <>{node}{isBest(r, k) && <Badge color="yellow" size="xs" ml={4} leftSection={<IconStar size={9} />}>최고</Badge>}</>

  const days = Number(range)
  const perfs = [BASELINE_PERF, ...CLONE_ACCOUNTS.map((c) => c.perf)].filter((p) => sel.includes(p.id))
  const data = BASELINE_PERF.series.slice(-days).map((pt, i) => {
    const row: Record<string, string | number> = { date: pt.date }
    perfs.forEach((p) => {
      const sl = p.series.slice(-days)
      row[p.id] = Math.round((((sl[i].equity / sl[0].equity) - 1) * 100) * 100) / 100
    })
    return row
  })
  const series = perfs.map((p, i) => ({ name: p.id, label: p.id === BASE_ID ? 'baseline (KOSPI)' : p.name, color: p.id === BASE_ID ? 'gray.6' : LINE_COLORS[i % LINE_COLORS.length], ...(p.id === BASE_ID ? { strokeDasharray: '6 4' } : {}) }))
  const onlyBase = perfs.length === 1
  const clonesSel = CLONE_ACCOUNTS.filter((c) => sel.includes(c.id))
  const segLabels = BASELINE_PERF.segments.map((s) => s.label)

  return (
    <Stack gap="sm">
      <Alert color="indigo" variant="light" icon={<IconInfoCircle size={18} />}>내 전략과 다른 사람 전략을 복제한 별도 계좌에서 같은 기간·같은 초기자본으로 운영한 결과를 비교합니다.</Alert>
      <Paper p="sm">
        <Group gap="sm" wrap="wrap">
          <Text size="xs" c="dimmed">비교 대상</Text>
          <Chip.Group multiple value={sel} onChange={(v) => setSel(v.includes(BASE_ID) ? v : [BASE_ID, ...v])}>
            <Group gap={6}>
              <Chip value={BASE_ID} size="xs" disabled checked>baseline (고정)</Chip>
              {CLONE_ACCOUNTS.map((c) => <Chip key={c.id} value={c.id} size="xs">{c.name}</Chip>)}
            </Group>
          </Chip.Group>
        </Group>
      </Paper>

      <Area title="비교 표" flush emptyText="비교할 계좌를 선택하세요" onRetry={() => setDemo('ready')}>
        <Table.ScrollContainer minWidth={900}>
          <Table>
            <Table.Thead><Table.Tr>
              <Table.Th>대상</Table.Th><Table.Th ta="center">구분</Table.Th><SortTh label="누적수익률" k="cumReturn" {...th} /><SortTh label="baseline 대비 초과수익" k="excess" {...th} />
              <SortTh label="MDD" k="mdd" {...th} /><SortTh label="샤프" k="sharpe" {...th} /><SortTh label="승률" k="winRate" {...th} /><SortTh label="손익비" k="payoffRatio" {...th} />
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {(demo === 'empty' ? [] : rows).map((r) => {
                const c = clone(r.id)
                return (
                  <Table.Tr key={r.id} bg={r.id === BASE_ID ? 'var(--mantine-color-default-hover)' : undefined}>
                    <Table.Td><Group gap={6} wrap="nowrap"><Text size="xs" fw={600}>{r.name}</Text>{c ? <><Badge color="gray" size="xs">{c.id}</Badge><ModeBadge mode={c.mode} /></> : <Badge color="gray" size="xs" variant="outline">고정</Badge>}</Group></Table.Td>
                    <Table.Td ta="center"><Badge color={r.kind === 'BASELINE' ? 'gray' : 'indigo'} variant="light" size="sm">{kindLabel(r)}</Badge></Table.Td>
                    <Table.Td ta="right">{cell(r, 'cumReturn', <Delta value={r.cumReturn} text={formatChangeRate(r.cumReturn)} />)}</Table.Td>
                    <Table.Td ta="right">{cell(r, 'excess', <Delta value={r.excess} text={`${r.excess > 0 ? '+' : ''}${r.excess.toFixed(2)}%p`} />)}</Table.Td>
                    <Table.Td ta="right">{cell(r, 'mdd', formatPercent(r.mdd))}</Table.Td>
                    <Table.Td ta="right">{cell(r, 'sharpe', formatRatio(r.sharpe))}</Table.Td>
                    <Table.Td ta="right">{r.id === BASE_ID ? '-' : cell(r, 'winRate', formatPercent(r.winRate))}</Table.Td>
                    <Table.Td ta="right">{r.id === BASE_ID ? '-' : cell(r, 'payoffRatio', formatRatio(r.payoffRatio))}</Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        <Group p="xs" justify="space-between" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          <Text size="xs" c="dimmed">각 지표에서 가장 좋은 값에 ★ 최고 표시 (MDD는 0에 가까울수록 좋음)</Text>
          <Button variant="default" onClick={() => setOpen((o) => !o)}>{open ? '전략 버전별 성과 접기' : '전략 버전별 성과 펼치기'}</Button>
        </Group>
        <Collapse expanded={open}>
          <Table.ScrollContainer minWidth={900}>
            <Table>
              <Table.Thead><Table.Tr>
                <Table.Th>전략명</Table.Th><Table.Th ta="center">버전</Table.Th><Table.Th ta="center">승인 상태</Table.Th><Table.Th ta="center">기준</Table.Th>
                <Table.Th ta="right">누적수익률</Table.Th><Table.Th ta="right">MDD</Table.Th><Table.Th ta="right">샤프</Table.Th><Table.Th ta="right">승률</Table.Th><Table.Th ta="right">손익비</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {STRATEGY_PERFORMANCE.map((p) => {
                  const st = strategies.find((x) => x.id === p.id)
                  if (!st) return null
                  return (
                    <Table.Tr key={p.id}>
                      <Table.Td>{p.name}</Table.Td><Table.Td ta="center">v{st.version}</Table.Td>
                      <Table.Td ta="center"><Group gap={4} justify="center" wrap="nowrap"><ApprovalBadge status={st.approval} />{st.approval !== 'OPERATING' && <OrderableBadge approval={st.approval} engine={st.engine} />}</Group></Table.Td>
                      <Table.Td ta="center"><Badge color={p.basis === 'LIVE_SIM' ? 'teal' : 'gray'} variant="outline" size="sm">{p.basis === 'LIVE_SIM' ? '실시간 모의' : '백테스트'}</Badge></Table.Td>
                      <Table.Td ta="right"><Delta value={p.stats.cumReturn} text={formatChangeRate(p.stats.cumReturn)} /></Table.Td>
                      <Table.Td ta="right">{formatPercent(p.stats.mdd)}</Table.Td><Table.Td ta="right">{formatRatio(p.stats.sharpe)}</Table.Td>
                      <Table.Td ta="right">{formatPercent(p.stats.winRate)}</Table.Td><Table.Td ta="right">{formatRatio(p.stats.payoffRatio)}</Table.Td>
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Collapse>
      </Area>

      <Area title="누적수익률 곡선" emptyText="비교할 계좌를 선택하세요" skeleton={8} onRetry={() => setDemo('ready')}
        extra={<SegmentedControl value={range} onChange={setRange} data={[{ value: '22', label: '1개월' }, { value: '63', label: '3개월' }]} />}>
        {onlyBase && <Alert color="yellow" variant="light" mb="xs" py={6}>baseline만 선택되어 baseline 선만 표시합니다. 복제 계좌를 선택하면 비교선이 추가됩니다.</Alert>}
        <LineChart h={280} data={data} dataKey="date" series={series} curveType="linear" withDots={false} withLegend legendProps={{ verticalAlign: 'bottom', height: 28 }}
          yAxisProps={{ domain: ['auto', 'auto'], width: 56, tickFormatter: (v: number) => `${v}%` }} xAxisProps={{ minTickGap: 48 }}
          tooltipProps={{
            content: ({ payload, label }: { payload?: readonly { name?: unknown; value?: unknown; color?: unknown }[]; label?: unknown }) => {
              if (!payload || payload.length === 0) return null
              return <TipBox label={String(label)} rows={payload.map((p) => ({ name: String(series.find((s) => s.name === p.name)?.label ?? p.name), color: String(p.color), text: formatChangeRate(Number(p.value)) }))} />
            },
          }} />
      </Area>

      <Area title="구간별 성과" flush emptyText="비교할 계좌를 선택하세요" onRetry={() => setDemo('ready')}>
        <Table.ScrollContainer minWidth={640}>
          <Table>
            <Table.Thead><Table.Tr>
              <Table.Th>구간</Table.Th>{clonesSel.map((c) => <Table.Th key={c.id} ta="right">{c.name}</Table.Th>)}<Table.Th ta="right">baseline</Table.Th>
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {segLabels.map((label, i) => (
                <Table.Tr key={label}>
                  <Table.Td>{label}</Table.Td>
                  {clonesSel.map((c) => {
                    const sg = c.perf.segments[i]
                    return <Table.Td key={c.id} ta="right"><Delta value={sg.strategy} text={formatChangeRate(sg.strategy)} />{sg.strategy > sg.baseline && <Badge color="teal" size="xs" ml={4}>▲ 초과</Badge>}</Table.Td>
                  })}
                  <Table.Td ta="right"><Delta value={BASELINE_PERF.segments[i].baseline} text={formatChangeRate(BASELINE_PERF.segments[i].baseline)} /></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Area>

      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="sm">
        {CLONE_ACCOUNTS.map((c) => (
          <Paper key={c.id} p="sm">
            <Group justify="space-between" mb={4}><Text fw={650} size="sm">{c.name}</Text><ModeBadge mode={c.mode} /></Group>
            <Stack gap={2}>
              <Text size="xs" c="dimmed">출처 · {c.sourceType === 'MINE' ? '내 전략' : `타인(${c.sourceOwner})`}</Text>
              <Text size="xs">원본 전략: {c.sourceStrategyName}</Text>
              <Text size="xs">시작일 {c.startedAt}</Text>
              <Text size="sm" fw={700}>{formatKRW(c.currentEquity)}</Text>
              <Text size="xs"><Delta value={c.perf.stats.cumReturn} text={`누적수익률 ${formatChangeRate(c.perf.stats.cumReturn)}`} /></Text>
              {c.sourceType === 'COPIED' && <Text size="xs" c="dimmed">복제본이며 원본과 독립된 별도 계좌에서 운영됩니다</Text>}
            </Stack>
            <Button variant="default" mt="xs" disabled>복제 설정 보기</Button>
          </Paper>
        ))}
      </SimpleGrid>
    </Stack>
  )
}
