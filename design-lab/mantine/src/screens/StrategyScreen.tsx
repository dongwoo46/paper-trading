import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  Alert, Badge, Box, Button, Chip, Code, Collapse, CopyButton, Divider, Group, Modal, Paper, ScrollArea, Select, SegmentedControl, SimpleGrid, Stack, Stepper, Table, Tabs,
  Text, TextInput, Timeline, Tooltip,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconCircleCheck, IconPlayerPause, IconPlayerPlay, IconX } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { Area, ApprovalBadge, EngineBadge, Kpi, OrderableBadge, PolicyNotice, SideBadge, SortTh, StatusBadge } from '../ui'
import { KIND_LABEL, useSort } from '../uiUtil'
import { ACCOUNTS, FIXED_NOW, SIGNAL_LOGS, STOCKS, strategyDslJson, type SignalLog, type Strategy } from '../shared/data'
import { APPROVAL_LABEL, CREATOR_LABEL, ENGINE_LABEL, formatDateTime, formatInt, formatKRW, formatPercent, VALIDATION_LABEL } from '../shared/format'

const ALL = '전체'
const accName = (id: string | null) => (id ? ACCOUNTS.find((a) => a.id === id)?.name ?? id : '-')
const nameOfCode = (c: string) => STOCKS.find((s) => s.code === c)?.name ?? c
const S_GET: Record<string, (s: Strategy) => number | string> = {
  default: (s) => `${s.family}${String(s.version).padStart(3, '0')}`, name: (s) => s.name, version: (s) => s.version, lastSignalAt: (s) => s.lastSignalAt ?? '', signals24h: (s) => s.signals24h,
}
const L_GET: Record<string, (l: SignalLog) => number | string> = { at: (l) => l.at, latencyMs: (l) => l.latencyMs }
const TODAY = FIXED_NOW.slice(0, 10)
const weekAgo = new Date(new Date(`${TODAY}T00:00:00Z`).getTime() - 7 * 86400000).toISOString().slice(0, 10)

export default function StrategyScreen() {
  const { strategies, navExtra, demo, setDemo } = useApp()
  const [approval, setApproval] = useState(ALL)
  const [engine, setEngine] = useState(navExtra?.engine ?? ALL)
  const [creator, setCreator] = useState(ALL)
  const [kind, setKind] = useState(ALL)
  const [family, setFamily] = useState(ALL)
  const [q, setQ] = useState('')
  const [view, setView] = useState('list')
  const [sel, setSel] = useState<string | null>(null)

  const rows = useMemo(() => strategies.filter((s) => (approval === ALL || s.approval === approval) && (engine === ALL || s.engine === engine)
    && (creator === ALL || s.creator === creator) && (kind === ALL || s.kind === kind) && (family === ALL || s.family === family) && s.name.toLowerCase().includes(q.toLowerCase())), [strategies, approval, engine, creator, kind, family, q])
  const { sorted, key, dir, toggle } = useSort(rows, 'default', 'asc', S_GET)
  const th = { sortKey: key, dir, onSort: toggle }
  const cur = strategies.find((s) => s.id === sel) ?? null
  const families = [...new Map(strategies.map((s) => [s.family, s.familyName])).entries()]
  const signals24h = strategies.reduce((a, s) => a + s.signals24h, 0)
  const resetFilters = () => { setApproval(ALL); setEngine(ALL); setCreator(ALL); setKind(ALL); setFamily(ALL); setQ('') }

  const opts = (labels: Record<string, string>, skip: string[] = []) => [ALL, ...Object.keys(labels).filter((k) => !skip.includes(k)).map((k) => ({ value: k, label: labels[k] }))].map((o) => (typeof o === 'string' ? { value: ALL, label: ALL } : o))

  return (
    <Stack gap="sm">
      <PolicyNotice />
      <SimpleGrid cols={{ base: 2, sm: 3, xl: 5 }} spacing="sm">
        <Kpi label="전체 전략" value={`${strategies.length}개`} />
        <Kpi label="운영중" value={`${strategies.filter((s) => s.approval === 'OPERATING').length}개`} />
        <Kpi label="승인 대기" value={`${strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length}개`} />
        <Kpi label="엔진 실행 중" value={`${strategies.filter((s) => s.engine === 'RUNNING').length}개`} />
        <Kpi label="최근 24시간 signal" value={`${formatInt(signals24h)}건`} />
      </SimpleGrid>

      <Area title={`전략 목록 (${rows.length}개)`} flush emptyText="등록된 전략이 없습니다" onRetry={() => setDemo('ready')}
        emptyAction={<Button>전략 등록</Button>}
        extra={<SegmentedControl value={view} onChange={setView} data={[{ value: 'list', label: '목록' }, { value: 'tree', label: '버전 계보' }]} />}>
        {demo !== 'loading' && (
          <Group gap="xs" p="sm" align="flex-end" wrap="wrap" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
            <Select label="승인 상태" size="xs" w={120} allowDeselect={false} value={approval} onChange={(v) => setApproval(v ?? ALL)} data={opts(APPROVAL_LABEL, ['REJECTED'])} />
            <Select label="엔진 상태" size="xs" w={120} allowDeselect={false} value={engine} onChange={(v) => setEngine(v ?? ALL)} data={opts(ENGINE_LABEL)} />
            <Select label="생성 주체" size="xs" w={110} allowDeselect={false} value={creator} onChange={(v) => setCreator(v ?? ALL)} data={opts(CREATOR_LABEL)} />
            <Select label="규칙 종류" size="xs" w={150} allowDeselect={false} value={kind} onChange={(v) => setKind(v ?? ALL)} data={opts(KIND_LABEL)} />
            <Select label="family" size="xs" w={160} allowDeselect={false} value={family} onChange={(v) => setFamily(v ?? ALL)} data={[{ value: ALL, label: ALL }, ...families.map(([v, l]) => ({ value: v, label: l }))]} />
            <TextInput label="전략명 검색" size="xs" w={160} value={q} onChange={(e) => setQ(e.currentTarget.value)} />
            <Button variant="default" onClick={resetFilters}>초기화</Button>
          </Group>
        )}
        {view === 'tree' ? <Lineage rows={rows} sel={sel} onPick={setSel} /> : sorted.length === 0 ? (
          <Text ta="center" c="dimmed" py="lg" size="sm">조건에 맞는 전략이 없습니다</Text>
        ) : (
          <Table.ScrollContainer minWidth={1350}>
            <Table>
              <Table.Thead><Table.Tr>
                <SortTh label="전략명" k="name" align="left" {...th} /><Table.Th>전략 family</Table.Th><SortTh label="버전" k="version" align="center" {...th} /><Table.Th ta="center">부모 버전</Table.Th>
                <Table.Th ta="center">규칙 종류</Table.Th><Table.Th ta="center">생성 주체</Table.Th><Table.Th ta="center">승인 상태</Table.Th><Table.Th ta="center">엔진 상태</Table.Th>
                <Table.Th ta="center">주문 가능</Table.Th><Table.Th>대상 계좌</Table.Th><SortTh label="최근 signal" k="lastSignalAt" align="left" {...th} /><SortTh label="24시간 signal" k="signals24h" {...th} />
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {sorted.map((s) => (
                  <Table.Tr key={s.id} onClick={() => setSel(s.id)} style={{ cursor: 'pointer' }} bg={s.id === sel ? 'var(--mantine-color-indigo-light)' : undefined}>
                    <Table.Td><Text size="xs" fw={600}>{s.name}</Text><Text size="xs" c="dimmed">{KIND_LABEL[s.kind]}</Text></Table.Td>
                    <Table.Td>{s.familyName}</Table.Td><Table.Td ta="center">v{s.version}</Table.Td>
                    <Table.Td ta="center">{s.parentId ? `v${s.parentVersion} ← ${s.parentId}` : '-'}</Table.Td>
                    <Table.Td ta="center">{KIND_LABEL[s.kind]}</Table.Td><Table.Td ta="center">{CREATOR_LABEL[s.creator]}</Table.Td>
                    <Table.Td ta="center"><ApprovalBadge status={s.approval} /></Table.Td><Table.Td ta="center"><EngineBadge state={s.engine} /></Table.Td>
                    <Table.Td ta="center"><OrderableBadge approval={s.approval} engine={s.engine} /></Table.Td>
                    <Table.Td>{accName(s.accountId)}</Table.Td><Table.Td>{s.lastSignalAt ? formatDateTime(s.lastSignalAt) : '-'}</Table.Td><Table.Td ta="right">{formatInt(s.signals24h)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Area>

      <Detail s={cur} />
      <SignalLog selected={cur} />
    </Stack>
  )
}

function Lineage({ rows, sel, onPick }: { rows: Strategy[]; sel: string | null; onPick: (id: string) => void }) {
  const fams = [...new Set(rows.map((r) => r.family))]
  return (
    <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} p="sm" spacing="md">
      {fams.map((f) => {
        const list = rows.filter((r) => r.family === f).sort((a, b) => a.version - b.version)
        return (
          <Paper key={f} p="sm">
            <Text size="sm" fw={650} mb="xs">{list[0].familyName}</Text>
            <Timeline active={list.length} bulletSize={20} lineWidth={2}>
              {list.map((s) => (
                <Timeline.Item key={s.id} title={<Group gap={6}><Text size="sm" fw={600} style={{ cursor: 'pointer' }} c={s.id === sel ? 'indigo' : undefined} onClick={() => onPick(s.id)}>v{s.version}</Text><ApprovalBadge status={s.approval} /></Group>}
                  bullet={s.approval === 'OPERATING' ? <IconCheck size={12} /> : undefined} color={s.approval === 'OPERATING' ? 'teal' : 'gray'}>
                  <Text size="xs" c="dimmed">{s.name}</Text>
                </Timeline.Item>
              ))}
            </Timeline>
          </Paper>
        )
      })}
    </SimpleGrid>
  )
}

function Detail({ s }: { s: Strategy | null }) {
  const { updateStrategy, demo, setDemo, strategies } = useApp()
  const [confirm, setConfirm] = useState(false)
  const [dslOpen, setDslOpen] = useState(true)
  const family = s ? strategies.filter((x) => x.family === s.family).sort((a, b) => a.version - b.version) : []

  const approve = () => {
    if (!s) return
    updateStrategy(s.id, { approval: 'OPERATING', approvedAt: TODAY, approvedBy: '사용자(본인)', engine: 'PAUSED', accountId: s.accountId ?? 'ACC-LOCAL' })
    setConfirm(false)
    notifications.show({ color: 'teal', title: '승인 완료', message: `${s.name}이(가) 운영중으로 전환되었습니다. 엔진은 일시정지 상태입니다.` })
  }
  const reasonBox = (x: Strategy): string | null => {
    if (x.approval !== 'OPERATING') return x.approval === 'INACTIVE' ? '비활성 전략입니다. 운영중이 아니면 주문이 생성되지 않습니다' : '승인 전 전략입니다. 승인되기 전에는 주문이 생성되지 않습니다'
    if (x.engine !== 'RUNNING') return `엔진이 ${ENGINE_LABEL[x.engine]} 상태입니다`
    return null
  }
  const reason = s ? reasonBox(s) : null
  const dsl = s ? s.dsl : null

  return (
    <Area title="전략 상세" emptyText="표시할 전략이 없습니다" skeleton={6} onRetry={() => setDemo('ready')}>
      {!s ? <Text ta="center" c="dimmed" py="xl" size="sm">왼쪽에서 전략을 선택하세요</Text> : (
        <Tabs defaultValue="overview" keepMounted={false}>
          <Tabs.List mb="sm"><Tabs.Tab value="overview">개요</Tabs.Tab><Tabs.Tab value="risk">리스크 제한</Tabs.Tab><Tabs.Tab value="dsl">전략 DSL</Tabs.Tab><Tabs.Tab value="history">버전 이력</Tabs.Tab></Tabs.List>

          <Tabs.Panel value="overview">
            <Stack gap="sm">
              {reason && <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />} title="주문 불가">{reason}</Alert>}
              <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
                {([
                  ['전략명', s.name], ['family', s.familyName], ['버전', `v${s.version}`], ['부모 버전', s.parentId ? `v${s.parentVersion} ← ${s.parentId}` : '-'],
                  ['생성 주체', CREATOR_LABEL[s.creator]], ['생성일', s.createdAt], ['변경 이유', s.changeReason],
                  ['승인 상태', <ApprovalBadge key="a" status={s.approval} />], ['승인자·승인일', s.approvedBy ? `${s.approvedBy} · ${s.approvedAt}` : '승인 전'],
                  ['엔진 상태', <EngineBadge key="e" state={s.engine} />], ['주문 가능 여부', <OrderableBadge key="o" approval={s.approval} engine={s.engine} />],
                ] as [string, ReactNode][]).map(([k, v]) => <Box key={k}><Text size="xs" c="dimmed">{k}</Text><Text size="xs" fw={600} component="div">{v}</Text></Box>)}
              </SimpleGrid>
              <Box><Text size="xs" c="dimmed" mb={2}>대상 종목</Text><Group gap={4}>{s.universe.map((c) => <Badge key={c} color="gray" variant="outline">{nameOfCode(c)}</Badge>)}</Group></Box>
              <Divider label="사람만 실행할 수 있는 작업" labelPosition="left" />
              <Group gap="xs" wrap="wrap">
                <Tooltip label="승인대기 상태에서만 승인할 수 있습니다" disabled={s.approval === 'PENDING_APPROVAL'}>
                  <Button color="teal" leftSection={<IconCircleCheck size={14} />} disabled={s.approval !== 'PENDING_APPROVAL' || demo === 'loading'} onClick={() => setConfirm(true)}>승인</Button>
                </Tooltip>
                <Tooltip label="운영중 전략만 비활성화할 수 있습니다" disabled={s.approval === 'OPERATING'}>
                  <Button color="gray" variant="default" disabled={s.approval !== 'OPERATING'} onClick={() => updateStrategy(s.id, { approval: 'INACTIVE', engine: 'STOPPED' })}>비활성화</Button>
                </Tooltip>
                <Tooltip label="운영중 전략만 엔진을 제어할 수 있습니다" disabled={s.approval === 'OPERATING'}>
                  <Button variant="default" disabled={s.approval !== 'OPERATING'} leftSection={s.engine === 'RUNNING' ? <IconPlayerPause size={14} /> : <IconPlayerPlay size={14} />}
                    onClick={() => updateStrategy(s.id, { engine: s.engine === 'RUNNING' ? 'PAUSED' : 'RUNNING' })}>{s.engine === 'RUNNING' ? '엔진 일시정지' : '엔진 재개'}</Button>
                </Tooltip>
              </Group>
              {s.approval !== 'PENDING_APPROVAL' && s.approval !== 'OPERATING' && <Text size="xs" c="dimmed">승인 버튼은 승인대기 전략에서만 활성화됩니다. 승인 전 전략은 주문 불가입니다.</Text>}
            </Stack>
            <Modal opened={confirm} onClose={() => setConfirm(false)} title="전략 승인 확인" centered size="sm">
              <Text size="sm">{s.name}을(를) 승인하면 실시간 운영 대상이 됩니다. 승인자와 시각이 승인 이력에 남습니다.</Text>
              <Group justify="flex-end" mt="md"><Button variant="default" onClick={() => setConfirm(false)}>취소</Button><Button color="teal" onClick={approve}>승인 확정</Button></Group>
            </Modal>
          </Tabs.Panel>

          <Tabs.Panel value="risk">
            <Table>
              <Table.Thead><Table.Tr><Table.Th>항목</Table.Th><Table.Th ta="right">값</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                <Table.Tr><Table.Td>주문당 최대 금액</Table.Td><Table.Td ta="right">{formatKRW(s.riskLimits.maxOrderAmount)}</Table.Td></Table.Tr>
                <Table.Tr><Table.Td>종목 최대 비중</Table.Td><Table.Td ta="right">{formatPercent(s.riskLimits.maxPositionWeight)}</Table.Td></Table.Tr>
                <Table.Tr><Table.Td>일일 최대 주문 수</Table.Td><Table.Td ta="right">{formatInt(s.riskLimits.dailyMaxOrders)}건</Table.Td></Table.Tr>
                <Table.Tr><Table.Td>중복 차단 구간</Table.Td><Table.Td ta="right">{formatInt(s.riskLimits.duplicateWindowSec)}초</Table.Td></Table.Tr>
                <Table.Tr><Table.Td>전략 손실 한도</Table.Td><Table.Td ta="right">{formatPercent(s.riskLimits.maxLossRate)}</Table.Td></Table.Tr>
              </Table.Tbody>
            </Table>
            <Group justify="flex-end" mt="xs"><Button variant="default" disabled>편집</Button></Group>
          </Tabs.Panel>

          <Tabs.Panel value="dsl">
            {dsl && (
              <Stack gap="xs">
                <Stack gap={2}>
                  <Text size="xs"><b>진입 조건</b> {dsl.entry ? `${dsl.entry.rule} ${JSON.stringify(dsl.entry.params)}` : '없음(청산 전용)'}</Text>
                  <Text size="xs"><b>청산 조건</b> {dsl.exit.map((x) => `${x.rule} ${JSON.stringify(x.params)}`).join(' / ')}</Text>
                  <Text size="xs"><b>포지션 크기</b> {dsl.positionSize.mode === 'FIXED_AMOUNT' ? `고정 금액 ${formatKRW(dsl.positionSize.value)}` : `총자산의 ${dsl.positionSize.value}%`}</Text>
                  <Text size="xs"><b>보유 기간</b> 최대 {dsl.holdingPeriod.maxDays}일</Text>
                  <Text size="xs"><b>리스크 제한</b> 주문당 {formatKRW(dsl.riskLimits.maxOrderAmount)} · 일 {dsl.riskLimits.dailyMaxOrders}건 · 손실 한도 {dsl.riskLimits.maxLossRate}%</Text>
                </Stack>
                <Group gap="xs">
                  <CopyButton value={strategyDslJson(s)}>{({ copied, copy }) => <Button variant="default" onClick={copy}>{copied ? '복사됨' : '복사'}</Button>}</CopyButton>
                  <Button variant="default" onClick={() => setDslOpen((o) => !o)}>{dslOpen ? '접기' : '펼치기'}</Button>
                </Group>
                <Collapse expanded={dslOpen}><ScrollArea h={280}><Code block>{strategyDslJson(s)}</Code></ScrollArea></Collapse>
              </Stack>
            )}
          </Tabs.Panel>

          <Tabs.Panel value="history">
            <Table>
              <Table.Thead><Table.Tr><Table.Th>버전</Table.Th><Table.Th ta="center">생성 주체</Table.Th><Table.Th>생성일</Table.Th><Table.Th>변경 이유</Table.Th><Table.Th ta="center">승인 상태</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {family.map((x) => (
                  <Table.Tr key={x.id} bg={x.id === s.id ? 'var(--mantine-color-indigo-light)' : undefined}>
                    <Table.Td>v{x.version}</Table.Td><Table.Td ta="center">{CREATOR_LABEL[x.creator]}</Table.Td><Table.Td>{x.createdAt}</Table.Td><Table.Td>{x.changeReason}</Table.Td><Table.Td ta="center"><ApprovalBadge status={x.approval} /></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Tabs.Panel>
        </Tabs>
      )}
    </Area>
  )
}

const VAL_COLOR: Record<string, string> = { PASSED: 'teal', REJECTED_RISK: 'orange', REJECTED_DUPLICATE: 'yellow', REJECTED_NOT_ORDERABLE: 'red' }

function SignalLog({ selected }: { selected: Strategy | null }) {
  const { setDemo } = useApp()
  const [val, setVal] = useState<string | null>(null)
  const [stId, setStId] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [period, setPeriod] = useState('w1')
  const [open, setOpen] = useState<string | null>(null)
  const rows = useMemo(() => SIGNAL_LOGS.filter((l) => (!selected || l.strategyId === selected.id) && (!val || l.validation === val) && (!stId || l.strategyId === stId) && (!code || l.code === code)
    && l.at.slice(0, 10) >= (period === 'today' ? TODAY : weekAgo)), [selected, val, stId, code, period])
  const { sorted, key, dir, toggle } = useSort(rows, 'at', 'desc', L_GET)
  const th = { sortKey: key, dir, onSort: toggle }
  const strategyOpts = [...new Map(SIGNAL_LOGS.map((l) => [l.strategyId, l.strategyName])).entries()].map(([value, label]) => ({ value, label }))

  return (
    <Area title={`signal · 자동 주문 로그${selected ? ` · ${selected.name}` : ''}`} flush emptyText="signal이 없습니다" onRetry={() => setDemo('ready')}>
      <Group gap="xs" p="sm" align="flex-end" wrap="wrap" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
        <Select label="검증 결과" size="xs" w={150} clearable placeholder="전체" value={val} onChange={setVal} data={Object.entries(VALIDATION_LABEL).map(([value, label]) => ({ value, label }))} />
        {!selected && <Select label="전략" size="xs" w={210} clearable searchable placeholder="전체" value={stId} onChange={setStId} data={strategyOpts} />}
        <Select label="종목" size="xs" w={140} clearable searchable placeholder="전체" value={code} onChange={setCode} data={STOCKS.map((s) => ({ value: s.code, label: s.name }))} />
        <SegmentedControl value={period} onChange={setPeriod} data={[{ value: 'today', label: '오늘' }, { value: 'w1', label: '1주' }]} />
        <Chip checked={false} onChange={() => undefined} size="xs" variant="outline">{formatInt(sorted.length)}건</Chip>
      </Group>
      {sorted.length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">signal이 없습니다</Text> : (
        <Table.ScrollContainer minWidth={1300} h={460}>
          <Table>
            <Table.Thead><Table.Tr>
              <SortTh label="시각" k="at" align="left" {...th} /><Table.Th>전략명</Table.Th><Table.Th>종목</Table.Th><Table.Th ta="center">구분</Table.Th><Table.Th>조건</Table.Th>
              <Table.Th ta="right">기준가</Table.Th><Table.Th ta="right">수량</Table.Th><Table.Th ta="center">검증 결과</Table.Th><Table.Th>사유</Table.Th><Table.Th>생성 주문</Table.Th><SortTh label="지연" k="latencyMs" {...th} />
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {sorted.map((l) => (
                <Fragment key={l.id}>
                  <Table.Tr onClick={() => setOpen(open === l.id ? null : l.id)} style={{ cursor: 'pointer' }} bg={open === l.id ? 'var(--mantine-color-indigo-light)' : undefined}>
                    <Table.Td>{formatDateTime(l.at)}</Table.Td><Table.Td>{l.strategyName}</Table.Td><Table.Td>{l.name}</Table.Td><Table.Td ta="center"><SideBadge side={l.side} /></Table.Td>
                    <Table.Td>{l.rule}</Table.Td><Table.Td ta="right">{formatKRW(l.triggerPrice)}</Table.Td><Table.Td ta="right">{formatInt(l.qty)}</Table.Td>
                    <Table.Td ta="center"><Badge color={VAL_COLOR[l.validation]} size="sm">{VALIDATION_LABEL[l.validation]}</Badge></Table.Td>
                    <Table.Td>{l.rejectReason ?? '-'}</Table.Td>
                    <Table.Td>{l.orderId ? <Group gap={4} wrap="nowrap"><Text size="xs">{l.orderId}</Text>{l.orderStatus && <StatusBadge status={l.orderStatus} />}</Group> : '-'}</Table.Td>
                    <Table.Td ta="right">{l.latencyMs}ms</Table.Td>
                  </Table.Tr>
                  {open === l.id && <Table.Tr><Table.Td colSpan={11} bg="var(--mantine-color-default-hover)"><Flow l={l} /></Table.Td></Table.Tr>}
                </Fragment>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Area>
  )
}

/** signal → Spring 검증 → 모의 주문 생성 → 포트폴리오 반영. 차단되면 차단 단계까지만 채운다. */
function Flow({ l }: { l: SignalLog }) {
  const blocked = l.validation !== 'PASSED'
  const steps = ['signal 발생', 'Spring 검증(주문 가능 여부·리스크·중복)', '모의 주문 생성', '포트폴리오 반영']
  return (
    <Stack gap="xs">
      <Stepper active={blocked ? 1 : 4} size="xs" iconSize={24} allowNextStepsSelect={false}>
        {steps.map((t, i) => (
          <Stepper.Step key={t} label={t} color={blocked && i === 1 ? 'red' : undefined}
            icon={blocked && i === 1 ? <IconX size={14} /> : undefined} completedIcon={blocked && i === 1 ? <IconX size={14} /> : undefined}
            description={blocked && i === 1 ? '차단됨' : undefined} />
        ))}
      </Stepper>
      {blocked && <Alert color="red" variant="light" py={6}>{VALIDATION_LABEL[l.validation]} — {l.rejectReason}</Alert>}
    </Stack>
  )
}
