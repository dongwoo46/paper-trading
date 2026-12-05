import { useState } from 'react'
import { Badge, Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Table, Text, UnstyledButton } from '@mantine/core'
import { useApp, type PageKey } from '../appContext'
import { EquityChart } from '../charts'
import { Area, ConnBadge, Delta, Kpi, SideBadge, SourceBadge, StateBody, StatusBadge } from '../ui'
import { getHomeSummary, INDEX_SCALE, MARKET_INDICES, NOTIFICATIONS, type EngineState } from '../shared/data'
import {
  formatChangeRate, formatInt, formatKRW, formatMs, formatPercent, formatQty, formatSignedInt, formatSignedKRW, formatDateTime,
} from '../shared/format'

const RANGES = [{ value: '5', label: '1주' }, { value: '22', label: '1개월' }, { value: '63', label: '3개월' }]
const idx = (v: number) => (v / INDEX_SCALE).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const LEVEL_COLOR = { INFO: 'cyan', WARN: 'yellow', ERROR: 'red' } as const
const CLICK = { textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' } as const

export default function HomeScreen() {
  const { go, accountId, demo, setNotifOpen, strategies } = useApp()
  const [range, setRange] = useState('63')
  const s = getHomeSummary()
  const count = (e: EngineState) => strategies.filter((x) => x.engine === e).length
  const pending = strategies.filter((x) => x.approval === 'PENDING_APPROVAL').length
  const validating = strategies.filter((x) => x.approval === 'VALIDATING').length
  const engine: { label: string; state: EngineState; color: string }[] = [
    { label: '실행 중', state: 'RUNNING', color: 'green' }, { label: '일시정지', state: 'PAUSED', color: 'yellow' },
    { label: '중지', state: 'STOPPED', color: 'gray' }, { label: '미배포', state: 'NOT_DEPLOYED', color: 'gray' },
  ]
  const nav = (k: PageKey) => () => go(k)

  return (
    <Stack gap="sm">
      <Paper>
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing={0}>
          {MARKET_INDICES.map((m, i) => (
            <Group key={m.name} justify="space-between" px="md" py={8} wrap="nowrap"
              style={i > 0 ? { borderInlineStart: '1px solid var(--mantine-color-default-border)' } : undefined}>
              <div>
                <Text size="xs" c="dimmed" fw={600}>{m.name}</Text>
                <Text fw={700} size="md">{idx(m.value)}</Text>
              </div>
              <div style={{ textAlign: 'right' }}>
                <Text size="xs"><Delta value={m.change} text={formatSignedInt(m.change / INDEX_SCALE)} /></Text>
                <Text size="xs"><Delta value={m.changeRate} text={formatChangeRate(m.changeRate)} /></Text>
              </div>
            </Group>
          ))}
        </SimpleGrid>
      </Paper>

      <StateBody emptyText="표시할 지표가 없습니다" errorText="핵심 지표를 불러오지 못했습니다." skeleton={2}>
        <SimpleGrid cols={{ base: 2, sm: 3, xl: 6 }} spacing="sm">
          <Kpi label="총자산" value={formatKRW(s.totalEquity)} sub="포트폴리오 보기 →" onClick={nav('portfolio')} />
          <Kpi label="오늘 손익" value={<Delta value={s.dayPnl} text={formatSignedKRW(s.dayPnl)} />} sub={formatChangeRate(s.dayPnlRate)} subValue={s.dayPnl} />
          <Kpi label="누적 손익" value={<Delta value={s.totalPnl} text={formatSignedKRW(s.totalPnl)} />} sub={formatChangeRate(s.totalPnlRate)} subValue={s.totalPnl} />
          <Kpi label="예수금" value={formatKRW(s.cash)} sub={`현금 비중 ${formatPercent(s.cashRatio)}`} />
          <Kpi label="미체결 주문" value={`${formatInt(s.openOrderCount)}건`} sub="주문창 보기 →" onClick={nav('order')} />
          <Kpi label="오늘 체결" value={`${formatInt(s.todayExecutionCount)}건`} />
        </SimpleGrid>
      </StateBody>

      <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="sm">
        <Area title={`전략 엔진 상태 · 전체 ${strategies.length}개`} emptyText="등록된 전략이 없습니다">
          <SimpleGrid cols={2} spacing="xs">
            {engine.map((e) => (
              <Paper key={e.state} p="xs" component="button" onClick={() => go('strategy', undefined, { engine: e.state })} style={CLICK}>
                <Text size="xs" c="dimmed">{e.label}</Text>
                <Group gap={6}><Badge color={e.color} circle size="lg">{count(e.state)}</Badge><Text size="xs" c="dimmed">개 · 필터 보기</Text></Group>
              </Paper>
            ))}
          </SimpleGrid>
        </Area>

        <Paper p="sm">
          <Text fw={650} size="sm" mb={6}>승인 대기 전략</Text>
          <Group gap="lg">
            <div><Text size="xs" c="dimmed">승인대기</Text><Text fz={22} fw={800} c="yellow.7">{pending}건</Text></div>
            <div><Text size="xs" c="dimmed">검증중</Text><Text fz={22} fw={800} c="cyan.7">{validating}건</Text></div>
          </Group>
          <Text size="xs" c="dimmed" my={6}>승인 전에는 주문이 생성되지 않습니다</Text>
          <Button onClick={nav('research')}>검토하러 가기</Button>
        </Paper>

        <Area title="시장 데이터 수집 상태" emptyText="수집 상태가 없습니다" errorText="수집 상태를 불러오지 못했습니다.">
          <Stack gap={6}>
            {s.collector.map((c) => (
              <UnstyledButton key={c.id} onClick={nav('collector')}>
                <Paper p="xs"><Group justify="space-between"><Text size="sm" fw={600}>{c.name}</Text><Group gap="xs"><ConnBadge status={c.status} /><Text size="xs" c="dimmed">WS {formatMs(c.wsLatencyMs)}</Text></Group></Group></Paper>
              </UnstyledButton>
            ))}
          </Stack>
        </Area>
      </SimpleGrid>

      <Area title="최근 자동 주문" flush emptyText="전략이 만든 주문이 없습니다">
        <Table.ScrollContainer minWidth={720}>
          <Table>
            <Table.Thead><Table.Tr>
              <Table.Th>시각</Table.Th><Table.Th>전략명</Table.Th><Table.Th>종목</Table.Th><Table.Th ta="center">출처</Table.Th><Table.Th ta="center">구분</Table.Th>
              <Table.Th ta="right">수량</Table.Th><Table.Th ta="center">상태</Table.Th>
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {s.recentAutoOrders.map((o) => (
                <Table.Tr key={o.id}>
                  <Table.Td>{formatDateTime(o.createdAt)}</Table.Td><Table.Td>{o.strategyName}</Table.Td><Table.Td>{o.name}</Table.Td>
                  <Table.Td ta="center"><SourceBadge source={o.source} /></Table.Td><Table.Td ta="center"><SideBadge side={o.side} /></Table.Td>
                  <Table.Td ta="right">{formatQty(o.qty)}</Table.Td><Table.Td ta="center"><StatusBadge status={o.status} /></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Area>

      <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="sm">
        <div className="lg:col-span-2">
          <Area title="자산 추이" emptyText="자산 추이 데이터가 없습니다" skeleton={8} extra={<SegmentedControl value={range} onChange={setRange} data={RANGES} />}>
            <EquityChart accountId={accountId} days={Number(range)} mode="equity" />
          </Area>
        </div>
        <Area title="알림" emptyText="새 알림이 없습니다" extra={<Button variant="default" onClick={() => setNotifOpen(true)}>전체 보기</Button>}>
          <Stack gap={8}>
            {(demo === 'empty' ? [] : [...NOTIFICATIONS].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4)).map((n) => (
              <Group key={n.id} gap={6} wrap="nowrap" align="flex-start">
                <Badge color={LEVEL_COLOR[n.level]} size="xs" mt={2}>{n.level}</Badge>
                <div><Text size="xs" fw={600}>{n.title}</Text><Text size="xs" c="dimmed">{formatDateTime(n.at)}</Text></div>
              </Group>
            ))}
          </Stack>
        </Area>
      </SimpleGrid>
    </Stack>
  )
}
