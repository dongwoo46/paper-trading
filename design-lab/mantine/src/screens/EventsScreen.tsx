import { useEffect, useMemo, useState } from 'react'
import { Alert, Badge, Box, Button, Group, Loader, Paper, Progress, ScrollArea, Select, SegmentedControl, SimpleGrid, Stack, Table, Text, TextInput, Tooltip } from '@mantine/core'
import { IconAlertTriangle, IconInfoCircle, IconSearch } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { Area, Delta, PolicyNotice } from '../ui'
import { FIXED_NOW, MARKET_EVENTS, type EventKind, type MarketEvent, type Scenario, type SimulationStatus } from '../shared/data'
import { formatChangeRate, formatDateTime, formatInt, formatPercent, SIM_STATUS_LABEL } from '../shared/format'

const TEXT = '뉴스·공시·매크로 사건을 분류하고 시나리오별 영향을 시뮬레이션합니다. 결과는 참고 정보이며 주문을 만들지 않습니다.'
const KIND_LABEL: Record<EventKind, string> = { NEWS: '뉴스', DISCLOSURE: '공시', MACRO: '매크로' }
const KIND_COLOR: Record<EventKind, string> = { NEWS: 'cyan', DISCLOSURE: 'grape', MACRO: 'orange' }
const SIM_COLOR: Record<SimulationStatus, string> = { QUEUED: 'gray', RUNNING: 'cyan', DONE: 'teal', FAILED: 'red' }
const DIR_LABEL = { up: '상승', down: '하락', flat: '중립' } as const
const TODAY = FIXED_NOW.slice(0, 10)
const shift = (n: number) => new Date(new Date(`${TODAY}T00:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10)
const PERIODS: Record<string, string> = { all: '0000-00-00', d1: shift(1), w1: shift(7), m1: shift(30) }
const TICK_MS = 300
const TICK_STEP = 20

interface SimOverride { status: SimulationStatus; progress: number }

export default function EventsScreen() {
  const { go, setDemo } = useApp()
  const [kind, setKind] = useState('ALL')
  const [category, setCategory] = useState<string | null>(null)
  const [simSt, setSimSt] = useState<string | null>(null)
  const [period, setPeriod] = useState('all')
  const [q, setQ] = useState('')
  const [sector, setSector] = useState<string | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [over, setOver] = useState<Record<string, SimOverride>>({})

  const sim = (e: MarketEvent): SimOverride => over[e.id] ?? { status: e.simulation.status, progress: e.simulation.progress }
  const list = useMemo(() => MARKET_EVENTS.filter((e) => (kind === 'ALL' || e.kind === kind) && (!category || e.category === category)
    && (!simSt || (over[e.id]?.status ?? e.simulation.status) === simSt) && e.at.slice(0, 10) >= PERIODS[period] && e.title.toLowerCase().includes(q.toLowerCase())
    && (!sector || e.affectedSectors.includes(sector))).sort((a, b) => (a.at < b.at ? 1 : -1)), [kind, category, simSt, period, q, sector, over])
  const cur = MARKET_EVENTS.find((e) => e.id === sel) ?? null
  const categories = [...new Set(MARKET_EVENTS.map((e) => e.category))]

  const running = Object.entries(over).filter(([, v]) => v.status === 'RUNNING').map(([id]) => id).join(',')
  useEffect(() => {
    if (!running) return
    const t = window.setInterval(() => setOver((o) => {
      const n = { ...o }
      Object.keys(n).forEach((id) => {
        if (n[id].status !== 'RUNNING') return
        const p = n[id].progress + TICK_STEP
        n[id] = p >= 100 ? { status: 'DONE', progress: 100 } : { status: 'RUNNING', progress: p }
      })
      return n
    }), TICK_MS)
    return () => window.clearInterval(t)
  }, [running])

  return (
    <Stack gap="sm">
      <PolicyNotice text={TEXT} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Area title={`사건 목록 · 총 ${list.length}건`} flush emptyText="수집된 사건이 없습니다" onRetry={() => setDemo('ready')}>
          <Stack gap="xs" p="xs" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
            <TextInput size="xs" placeholder="사건 검색" leftSection={<IconSearch size={14} />} value={q} onChange={(e) => setQ(e.currentTarget.value)} aria-label="사건 검색" />
            <SegmentedControl fullWidth value={kind} onChange={setKind} data={[{ value: 'ALL', label: '전체' }, { value: 'NEWS', label: '뉴스' }, { value: 'DISCLOSURE', label: '공시' }, { value: 'MACRO', label: '매크로' }]} />
            <Group grow gap="xs">
              <Select size="xs" placeholder="사건 유형 전체" clearable value={category} onChange={setCategory} data={categories} aria-label="사건 유형" />
              <Select size="xs" placeholder="시뮬레이션 전체" clearable value={simSt} onChange={setSimSt} data={Object.entries(SIM_STATUS_LABEL).map(([value, label]) => ({ value, label }))} aria-label="시뮬레이션 상태" />
            </Group>
            <SegmentedControl fullWidth value={period} onChange={setPeriod} data={[{ value: 'all', label: '전체 기간' }, { value: 'd1', label: '1일' }, { value: 'w1', label: '1주' }, { value: 'm1', label: '1개월' }]} />
            {sector && <Badge color="indigo" style={{ cursor: 'pointer' }} onClick={() => setSector(null)}>영향 섹터: {sector} ✕ 해제</Badge>}
          </Stack>
          {list.length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">수집된 사건이 없습니다</Text> : (
            <ScrollArea h={620}>
              {list.map((e) => {
                const st = sim(e).status
                return (
                  <Box key={e.id} component="button" onClick={() => setSel(e.id)} w="100%" p="sm" aria-pressed={sel === e.id}
                    style={{ textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer', border: 0, borderBottom: '1px solid var(--mantine-color-default-border)', background: sel === e.id ? 'var(--mantine-color-indigo-light)' : 'transparent' }}>
                    <Group gap={4} mb={2} wrap="wrap"><Text size="xs" c="dimmed">{formatDateTime(e.at)}</Text><Badge color={KIND_COLOR[e.kind]} size="xs">{KIND_LABEL[e.kind]}</Badge><Badge color="gray" size="xs" variant="outline">{e.category}</Badge>
                      <Badge color={SIM_COLOR[st]} size="xs" ml="auto">{SIM_STATUS_LABEL[st]}</Badge></Group>
                    <Text size="sm" fw={600} lineClamp={2}>{e.title}</Text>
                    <Text size="xs" c="dimmed">{e.source}</Text>
                  </Box>
                )
              })}
            </ScrollArea>
          )}
        </Area>

        <Detail e={cur} sim={cur ? sim(cur) : null} onRun={(id) => setOver((o) => ({ ...o, [id]: { status: 'RUNNING', progress: 0 } }))} onSector={setSector} onStock={(c) => go('chart', c)} />
      </div>
    </Stack>
  )
}

function ScenarioCell({ label, color, s }: { label: string; color: string; s: Scenario }) {
  return (
    <Tooltip label={s.narrative} multiline w={280} withArrow>
      <Paper p="sm">
        <Group justify="space-between"><Badge color={color} size="sm">{label}</Badge><Text size="xs" c="dimmed">확률</Text></Group>
        <Text fz={22} fw={800} lh={1.2}>{formatPercent(s.probability, 0)}</Text>
        <Text size="xs">예상 영향률 <Delta value={s.expectedImpactPct} text={formatChangeRate(s.expectedImpactPct)} fw={700} /></Text>
        <Text size="xs" c="dimmed">영향 기간 {s.horizon}</Text>
        <Text size="xs" mt={4} lineClamp={2}>{s.narrative}</Text>
      </Paper>
    </Tooltip>
  )
}

function Detail({ e, sim, onRun, onSector, onStock }: { e: MarketEvent | null; sim: SimOverride | null; onRun: (id: string) => void; onSector: (s: string) => void; onStock: (code: string) => void }) {
  const { setDemo } = useApp()
  if (!e || !sim) {
    return <Area title="사건 상세" emptyText="표시할 사건이 없습니다" skeleton={8} onRetry={() => setDemo('ready')}><Text ta="center" c="dimmed" py="xl" size="sm">왼쪽에서 사건을 선택하세요</Text></Area>
  }
  const done = sim.status === 'DONE'
  const sc = e.scenarios
  const pending = (text: string) => <Text ta="center" c="dimmed" py="lg" size="sm">{text}</Text>
  const waitText = sim.status === 'QUEUED' ? '시뮬레이션 대기 중 — 결과 없음' : sim.status === 'RUNNING' ? '분석 중 — 시뮬레이션이 끝나면 표시됩니다' : '시뮬레이션 실패 — 결과 없음'

  return (
    <Stack gap="sm">
      <Area title={e.title} emptyText="표시할 사건이 없습니다" skeleton={3} onRetry={() => setDemo('ready')}>
        <Group gap={6} mb={4}><Badge color={KIND_COLOR[e.kind]} size="sm">{KIND_LABEL[e.kind]}</Badge><Badge color="gray" variant="outline" size="sm">{e.category}</Badge><Text size="xs" c="dimmed">{formatDateTime(e.at)} · {e.source}</Text></Group>
        <Text size="sm">{e.summary}</Text>
      </Area>

      <Area title="시나리오" emptyText="시나리오가 없습니다" skeleton={4} onRetry={() => setDemo('ready')}>
        {!done ? pending(waitText) : (
          <Stack gap="xs">
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
              <ScenarioCell label="강세" color="red" s={sc.bull} /><ScenarioCell label="중립" color="gray" s={sc.neutral} /><ScenarioCell label="약세" color="blue" s={sc.bear} />
            </SimpleGrid>
            <Progress.Root size="lg"><Progress.Section value={sc.bull.probability} color="red"><Progress.Label>강세 {sc.bull.probability}%</Progress.Label></Progress.Section>
              <Progress.Section value={sc.neutral.probability} color="gray"><Progress.Label>중립 {sc.neutral.probability}%</Progress.Label></Progress.Section>
              <Progress.Section value={sc.bear.probability} color="blue"><Progress.Label>약세 {sc.bear.probability}%</Progress.Label></Progress.Section></Progress.Root>
            <Text size="xs" c="dimmed">확률 합 {sc.bull.probability + sc.neutral.probability + sc.bear.probability}% · 시나리오 칸에 올리면 서술 전체를 볼 수 있습니다</Text>
          </Stack>
        )}
      </Area>

      <Area title="영향 대상" flush emptyText="영향 대상이 없습니다" onRetry={() => setDemo('ready')}>
        {!done ? pending(waitText) : (
          <>
            <Group gap={6} p="sm"><Text size="xs" c="dimmed">영향 섹터</Text>{e.affectedSectors.map((s) => <Badge key={s} color="indigo" variant="light" style={{ cursor: 'pointer' }} onClick={() => onSector(s)}>{s}</Badge>)}</Group>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>종목</Table.Th><Table.Th ta="center">방향</Table.Th><Table.Th ta="right">예상 영향률</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>{e.affectedStocks.map((s) => (
                <Table.Tr key={s.code} onClick={() => onStock(s.code)} style={{ cursor: 'pointer' }}>
                  <Table.Td>{s.name} <Text span size="xs" c="dimmed">{s.code}</Text></Table.Td>
                  <Table.Td ta="center"><Delta value={s.impactPct} text={DIR_LABEL[s.direction]} /></Table.Td>
                  <Table.Td ta="right"><Delta value={s.impactPct} text={formatChangeRate(s.impactPct)} /></Table.Td>
                </Table.Tr>))}</Table.Tbody>
            </Table>
          </>
        )}
      </Area>

      <Area title="근거 문서" flush emptyText="근거 문서가 없습니다" onRetry={() => setDemo('ready')}>
        <Table>
          <Table.Thead><Table.Tr><Table.Th>제목</Table.Th><Table.Th>출처</Table.Th><Table.Th>일자</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>{e.evidenceDocs.map((d) => (
            <Table.Tr key={d.title}><Table.Td><Tooltip label="문서 상세는 비교용에서 미구현"><Text size="xs" c="indigo" td="underline" style={{ cursor: 'help' }}>{d.title}</Text></Tooltip></Table.Td><Table.Td>{d.source}</Table.Td><Table.Td>{d.date}</Table.Td></Table.Tr>))}</Table.Tbody>
        </Table>
      </Area>

      <Area title="시뮬레이션 상태" emptyText="시뮬레이션 정보가 없습니다" onRetry={() => setDemo('ready')}
        extra={<Button variant="default" disabled={sim.status === 'RUNNING'} leftSection={sim.status === 'RUNNING' ? <Loader size={12} /> : undefined} onClick={() => onRun(e.id)}>
          {sim.status === 'RUNNING' ? '분석 중…' : sim.status === 'DONE' || sim.status === 'FAILED' ? '시뮬레이션 재실행' : '시뮬레이션 실행'}</Button>}>
        <Stack gap="xs">
          <Group gap="sm"><Badge color={SIM_COLOR[sim.status]}>{SIM_STATUS_LABEL[sim.status]}</Badge><Text size="xs">엔진 {e.simulation.engine}</Text></Group>
          {sim.status === 'FAILED' && <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />} py={6}>시뮬레이션이 실패했습니다. 재실행해 주세요.</Alert>}
          {sim.status === 'QUEUED' && <Alert color="gray" variant="light" icon={<IconInfoCircle size={16} />} py={6}>대기열에 있습니다. 실행을 누르면 시작합니다.</Alert>}
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="md">
            <div><Text size="xs" c="dimmed">시작</Text><Text size="xs" fw={600}>{e.simulation.startedAt ? formatDateTime(e.simulation.startedAt) : '-'}</Text></div>
            <div><Text size="xs" c="dimmed">종료</Text><Text size="xs" fw={600}>{e.simulation.finishedAt ? formatDateTime(e.simulation.finishedAt) : '-'}</Text></div>
            <div><Text size="xs" c="dimmed">진행률</Text><Text size="xs" fw={600}>{formatPercent(sim.progress, 0)}</Text></div>
            <div><Text size="xs" c="dimmed">시나리오 생성 수</Text><Text size="xs" fw={600}>{formatInt(sim.status === 'DONE' ? 3 : 0)}</Text></div>
          </SimpleGrid>
          <Progress value={sim.progress} animated={sim.status === 'RUNNING'} color={SIM_COLOR[sim.status]} />
        </Stack>
      </Area>
    </Stack>
  )
}
