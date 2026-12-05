import { useMemo, useState } from 'react'
import { DonutChart } from '@mantine/charts'
import { Alert, Badge, Box, Group, Progress, SegmentedControl, SimpleGrid, Stack, Table, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { EquityChart } from '../charts'
import { Area, Delta, Kpi, SortTh } from '../ui'
import { useSort } from '../uiUtil'
import { getPortfolioAnalysis, getStock, POSITIONS, type Contribution } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatRatio, formatSignedKRW } from '../shared/format'

const RANGES = [{ value: '22', label: '1개월' }, { value: '63', label: '3개월' }]
const COLORS = ['indigo.6', 'teal.6', 'orange.6', 'grape.6', 'cyan.6', 'lime.6']
const GET: Record<string, (c: Contribution) => number | string> = {
  name: (c) => c.name, pnl: (c) => c.pnl, pnlRate: (c) => c.pnlRate, share: (c) => c.share,
}

export default function PortfolioScreen() {
  const { accountId, go, demo, setDemo } = useApp()
  const [range, setRange] = useState('63')
  const [sector, setSector] = useState<string | null>(null)
  const pa = getPortfolioAnalysis(accountId)
  const positions = POSITIONS.filter((p) => p.accountId === accountId).length
  const rows = useMemo(() => pa.contributions.filter((c) => !sector || getStock(c.code).sector === sector), [pa, sector])
  const { sorted, key, dir, toggle } = useSort(rows, 'pnl', 'desc', GET)
  const maxAbs = Math.max(1, ...pa.contributions.map((c) => Math.abs(c.pnl)))
  const r = pa.risk
  const risks: { label: string; value: string; desc: string }[] = [
    { label: '포트폴리오 베타', value: formatRatio(r.beta), desc: 'KOSPI 1% 변동 시 예상 변동(%)' },
    { label: '1일 VaR 95%', value: `${formatKRW(r.var95OneDay)} (${formatPercent(r.var95Rate)})`, desc: '95% 신뢰수준 하루 최대 예상 손실, 총자산 대비' },
    { label: '상위 1종목 집중도', value: formatPercent(r.top1Weight), desc: '총자산 대비 최대 종목 비중' },
    { label: '상위 3종목 집중도', value: formatPercent(r.top3Weight), desc: '총자산 대비 상위 3종목 합' },
    { label: '연환산 변동성', value: formatPercent(r.volatilityAnnual), desc: '일간 수익률 표준편차 × √252' },
    { label: '최대낙폭 MDD', value: formatPercent(r.maxDrawdown), desc: '고점 대비 최대 하락폭' },
  ]
  const donut = pa.sectors.map((s, i) => ({ name: s.sector, value: s.weight, color: COLORS[i % COLORS.length] }))

  return (
    <Stack gap="sm">
      <SimpleGrid cols={{ base: 2, sm: 3, xl: 5 }} spacing="sm">
        <Kpi label="총자산" value={formatKRW(pa.totalEquity)} />
        <Kpi label="투자금액" value={formatKRW(pa.investedValue)} />
        <Kpi label="현금" value={formatKRW(pa.cash)} />
        <Kpi label="총 손익" value={<Delta value={pa.totalPnl} text={formatSignedKRW(pa.totalPnl)} />} sub={formatChangeRate(pa.totalPnlRate)} subValue={pa.totalPnl} />
        <Kpi label="포지션 수" value={`${formatInt(positions)}종목`} />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="sm">
        <Box className="lg:col-span-2">
          <Area
            title="자산 추이" note="5초 자동 갱신" emptyText="자산 추이 데이터가 없습니다" skeleton={8}
            errorText="벤치마크 데이터 없음 — 포트폴리오 선만 표시합니다."
            extra={<SegmentedControl value={range} onChange={setRange} data={RANGES} />}
          >
            <EquityChart accountId={accountId} days={Number(range)} mode="return" bench={demo !== 'error'} />
          </Area>
        </Box>
        <Area title="기간 수익률" flush emptyText="수익률 데이터가 없습니다" onRetry={() => setDemo('ready')}>
          <Table>
            <Table.Thead><Table.Tr>
              <Table.Th>기간</Table.Th><Table.Th ta="right">포트폴리오</Table.Th><Table.Th ta="right">KOSPI</Table.Th><Table.Th ta="right">초과수익</Table.Th>
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {pa.periodReturns.map((p) => {
                const ex = Math.round((p.portfolio - p.kospi) * 100) / 100
                return (
                  <Table.Tr key={p.label}>
                    <Table.Td>{p.label}</Table.Td>
                    <Table.Td ta="right"><Delta value={p.portfolio} text={formatChangeRate(p.portfolio)} /></Table.Td>
                    <Table.Td ta="right"><Delta value={p.kospi} text={formatChangeRate(p.kospi)} /></Table.Td>
                    <Table.Td ta="right"><Delta value={ex} text={`${ex > 0 ? '+' : ''}${ex.toFixed(2)}%p`} fw={600} /></Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Area>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="sm">
        <Area title="섹터 비중" flush emptyText="섹터 데이터가 없습니다" onRetry={() => setDemo('ready')}
          extra={sector && <Badge color="indigo" style={{ cursor: 'pointer' }} onClick={() => setSector(null)}>{sector} ✕ 필터 해제</Badge>}>
          <Group align="center" wrap="nowrap" p="sm" gap="md">
            <DonutChart data={donut} size={140} thickness={22} withTooltip tooltipDataSource="segment" valueFormatter={(v) => formatPercent(v)} />
            <Table style={{ flex: 1 }}>
              <Table.Thead><Table.Tr><Table.Th>섹터</Table.Th><Table.Th ta="right">평가금액</Table.Th><Table.Th ta="right">비중</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {[...pa.sectors].sort((a, b) => b.weight - a.weight).map((s) => (
                  <Table.Tr key={s.sector} onClick={() => setSector(sector === s.sector ? null : s.sector)} style={{ cursor: 'pointer' }}
                    bg={sector === s.sector ? 'var(--mantine-color-indigo-light)' : undefined}>
                    <Table.Td><Group gap={6} wrap="nowrap"><Box w={8} h={8} style={{ borderRadius: 2, background: `var(--mantine-color-${COLORS[pa.sectors.findIndex((x) => x.sector === s.sector) % COLORS.length].replace('.', '-')})` }} /><span>{s.sector}</span></Group></Table.Td>
                    <Table.Td ta="right">{formatKRW(s.value)}</Table.Td>
                    <Table.Td ta="right">{formatPercent(s.weight)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Group>
        </Area>

        <Area title={`종목 기여도${sector ? ` · ${sector}` : ''}`} flush emptyText="보유 종목이 없습니다" onRetry={() => setDemo('ready')}>
          <Table.ScrollContainer minWidth={560}>
            <Table>
              <Table.Thead><Table.Tr>
                <SortTh label="종목" k="name" align="left" sortKey={key} dir={dir} onSort={toggle} />
                <SortTh label="손익" k="pnl" sortKey={key} dir={dir} onSort={toggle} />
                <SortTh label="수익률" k="pnlRate" sortKey={key} dir={dir} onSort={toggle} />
                <SortTh label="기여 비중" k="share" sortKey={key} dir={dir} onSort={toggle} />
                <Table.Th w={110}>손익 막대</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {sorted.length === 0 && <Table.Tr><Table.Td colSpan={5} ta="center" c="dimmed">해당 섹터 종목이 없습니다</Table.Td></Table.Tr>}
                {sorted.map((c) => (
                  <Table.Tr key={c.code} onClick={() => go('chart', c.code)} style={{ cursor: 'pointer' }}>
                    <Table.Td>{c.name}</Table.Td>
                    <Table.Td ta="right"><Delta value={c.pnl} text={formatSignedKRW(c.pnl)} /></Table.Td>
                    <Table.Td ta="right"><Delta value={c.pnlRate} text={formatChangeRate(c.pnlRate)} /></Table.Td>
                    <Table.Td ta="right">{formatPercent(c.share)}</Table.Td>
                    <Table.Td><Progress value={(Math.abs(c.pnl) / maxAbs) * 100} color={c.pnl >= 0 ? 'red' : 'blue'} size="sm" /></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Area>
      </SimpleGrid>

      {r.top1Weight >= 25 ? (
        <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={16} />} title="집중도 경고">상위 1종목 비중이 {formatPercent(r.top1Weight)}로 25% 이상입니다.</Alert>
      ) : (
        <Text size="xs" c="dimmed">집중도 경고 기준: 상위 1종목 비중 25% 이상 (현재 {formatPercent(r.top1Weight)}, 해당 없음)</Text>
      )}
      <Area title="위험 지표" emptyText="위험 지표가 없습니다" onRetry={() => setDemo('ready')}>
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
          {risks.map((x) => <Kpi key={x.label} label={x.label} value={x.value} hint={x.desc} />)}
        </SimpleGrid>
      </Area>
    </Stack>
  )
}
