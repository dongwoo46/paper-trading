import { useState, type ReactNode } from 'react'
import {
  Alert, Badge, Box, Button, Chip, Code, Divider, Group, List, Modal, Paper, Progress, ScrollArea, SimpleGrid, Stack, Stepper, Table, Tabs, Text, Textarea, Timeline,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconBrain, IconCircleCheck, IconCircleX, IconRobot, IconUser } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { Area, ApprovalBadge, Delta, PolicyNotice } from '../ui'
import { ACCOUNTS, FIXED_NOW, strategyDslJson, type AiCandidate, type CandidateStatus } from '../shared/data'
import { APPROVAL_LABEL, formatChangeRate, formatInt, formatKRW, formatPercent, formatRatio } from '../shared/format'

const TEXT = 'AI는 전략 후보와 근거만 제안합니다. 주문은 사람이 승인한 전략만 실행합니다.'
const STATUS_ORDER: CandidateStatus[] = ['CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING']
const FILTERS: CandidateStatus[] = ['CANDIDATE', 'VALIDATING', 'PENDING_APPROVAL', 'OPERATING', 'REJECTED']
const RESULT_LABEL = { IMPROVED: '개선', NO_CHANGE: '변화 없음', REVERTED: '되돌림' } as const
const RESULT_COLOR = { IMPROVED: 'teal', NO_CHANGE: 'gray', REVERTED: 'orange' } as const
const ACTOR_ICON = { LLM: <IconRobot size={12} />, 'LLM(자동 수정)': <IconRobot size={12} />, USER: <IconUser size={12} /> }
const ACTOR_LABEL = { LLM: 'LLM', 'LLM(자동 수정)': 'LLM(자동 수정)', USER: '사용자' } as const
const REJECTED_COLOR = 'pink'
const StatusBadge = ({ status }: { status: CandidateStatus }) => (status === 'REJECTED' ? <Badge color={REJECTED_COLOR} size="sm">{APPROVAL_LABEL.REJECTED}</Badge> : <ApprovalBadge status={status} />)

export default function ResearchScreen() {
  const { candidates, demo, setDemo } = useApp()
  const [filters, setFilters] = useState<string[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const list = [...candidates].filter((c) => filters.length === 0 || filters.includes(c.status)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  const cur = candidates.find((c) => c.id === sel) ?? null

  return (
    <Stack gap="sm">
      <PolicyNotice text={TEXT} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <Area title={`후보 목록 · ${list.length}건`} flush emptyText="제안된 후보가 없습니다" onRetry={() => setDemo('ready')}>
          <Box p="xs" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
            <Chip.Group multiple value={filters} onChange={setFilters}>
              <Group gap={4}>{FILTERS.map((f) => <Chip key={f} value={f} size="xs">{APPROVAL_LABEL[f]}</Chip>)}</Group>
            </Chip.Group>
          </Box>
          {list.length === 0 || demo === 'empty' ? <Text ta="center" c="dimmed" py="lg" size="sm">제안된 후보가 없습니다</Text> : (
            <ScrollArea h={640}>
              {list.map((c) => (
                <Box key={c.id} component="button" onClick={() => setSel(c.id)} w="100%" p="sm" aria-pressed={sel === c.id}
                  style={{ textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer', border: 0, borderBottom: '1px solid var(--mantine-color-default-border)', background: sel === c.id ? 'var(--mantine-color-indigo-light)' : 'transparent' }}>
                  <Group justify="space-between" wrap="nowrap" mb={2}><Text size="sm" fw={650} lineClamp={1}>{c.title}</Text><StatusBadge status={c.status} /></Group>
                  <Text size="xs" c="dimmed">{c.createdAt} · 수정 {c.revisionLoop.used}/{c.revisionLoop.maxRevisions}</Text>
                  <Text size="xs">{c.backtest.sharpe === 0 && c.backtest.totalReturn === 0 ? '백테스트 전' : <>누적수익률 <Delta value={c.backtest.totalReturn} text={formatChangeRate(c.backtest.totalReturn)} /> · MDD {formatPercent(c.backtest.mdd)}</>}</Text>
                </Box>
              ))}
            </ScrollArea>
          )}
        </Area>

        <Stack gap="sm">
          <Detail c={cur} />
          <Decision c={cur} />
        </Stack>
      </div>
    </Stack>
  )
}

function Detail({ c }: { c: AiCandidate | null }) {
  const { strategies, setDemo } = useApp()
  return (
    <Area title={c ? c.title : '후보 상세'} emptyText="표시할 후보가 없습니다" skeleton={8} onRetry={() => setDemo('ready')}>
      {!c ? <Text ta="center" c="dimmed" py="xl" size="sm">왼쪽에서 후보를 선택하세요</Text> : (
        <Stack gap="sm">
          <Stepper active={c.status === 'REJECTED' ? 0 : STATUS_ORDER.indexOf(c.status) + (c.status === 'OPERATING' ? 1 : 0)} size="xs" iconSize={22}
            color={c.status === 'REJECTED' ? 'pink' : undefined}>
            {STATUS_ORDER.map((s) => <Stepper.Step key={s} label={APPROVAL_LABEL[s]} description={s === 'PENDING_APPROVAL' ? '사람 승인' : undefined} />)}
          </Stepper>
          {c.status === 'REJECTED' && <Alert color="pink" variant="light" icon={<IconCircleX size={16} />} py={6}>반려된 후보입니다. 주문 불가 — 전략으로 운영되지 않습니다.</Alert>}
          <Tabs defaultValue="rationale" keepMounted={false}>
            <Tabs.List mb="sm">
              <Tabs.Tab value="rationale">근거·설명</Tabs.Tab><Tabs.Tab value="bt">백테스트·리스크</Tabs.Tab><Tabs.Tab value="loop">자동 수정 루프</Tabs.Tab>
              <Tabs.Tab value="dsl">전략 DSL</Tabs.Tab><Tabs.Tab value="ver">버전 이력</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="rationale">
              <Stack gap="sm">
                <Text size="sm">{c.rationale}</Text>
                {c.evidence.length === 0 ? <Alert color="yellow" variant="light">근거 없는 전략은 제안되지 않습니다</Alert> : (
                  <Table>
                    <Table.Thead><Table.Tr><Table.Th>유형</Table.Th><Table.Th>제목</Table.Th><Table.Th>일자</Table.Th><Table.Th ta="right" w={160}>관련도</Table.Th></Table.Tr></Table.Thead>
                    <Table.Tbody>{c.evidence.map((e) => (
                      <Table.Tr key={e.title}><Table.Td><Badge color="gray" size="sm">{e.kind}</Badge></Table.Td><Table.Td>{e.title}</Table.Td><Table.Td>{e.date}</Table.Td>
                        <Table.Td><Group gap={6} wrap="nowrap" justify="flex-end"><Progress value={e.relevance} size="sm" w={70} /><Text size="xs">{formatPercent(e.relevance, 0)}</Text></Group></Table.Td></Table.Tr>))}</Table.Tbody>
                  </Table>
                )}
                <Text size="xs" c="dimmed">근거 없는 전략은 제안되지 않습니다</Text>
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="bt"><Backtest c={c} /></Tabs.Panel>

            <Tabs.Panel value="loop">
              <Stack gap="sm">
                <div>
                  <Text size="xs" mb={4}>수정 {c.revisionLoop.used} / 최대 {c.revisionLoop.maxRevisions}회, 변경 범위 ±{c.revisionLoop.maxParamChangePct}% 이내</Text>
                  <Progress value={(c.revisionLoop.used / c.revisionLoop.maxRevisions) * 100} size="md" color={c.revisionLoop.used >= c.revisionLoop.maxRevisions ? 'orange' : 'indigo'} />
                </div>
                {c.revisionLoop.used >= c.revisionLoop.maxRevisions && <Alert color="orange" variant="light" py={6} icon={<IconAlertTriangle size={16} />}>수정 횟수 한도 도달 — 루프 종료</Alert>}
                {c.revisionLoop.revisions.length === 0 ? <Text size="sm" c="dimmed" ta="center" py="md">자동 수정 이력이 없습니다</Text> : (
                  <Table.ScrollContainer minWidth={720}>
                    <Table>
                      <Table.Thead><Table.Tr><Table.Th ta="center">회차</Table.Th><Table.Th>시각</Table.Th><Table.Th>변경 내용</Table.Th><Table.Th>변경 이유</Table.Th><Table.Th ta="right">샤프 전→후</Table.Th><Table.Th ta="center">결과</Table.Th></Table.Tr></Table.Thead>
                      <Table.Tbody>{c.revisionLoop.revisions.map((r) => (
                        <Table.Tr key={r.no}><Table.Td ta="center">{r.no}</Table.Td><Table.Td>{r.at.replace('T', ' ')}</Table.Td><Table.Td>{r.change}</Table.Td><Table.Td>{r.reason}</Table.Td>
                          <Table.Td ta="right">{formatRatio(r.sharpeBefore)} → {formatRatio(r.sharpeAfter)}</Table.Td><Table.Td ta="center"><Badge color={RESULT_COLOR[r.result]} size="sm">{RESULT_LABEL[r.result]}</Badge></Table.Td></Table.Tr>))}</Table.Tbody>
                    </Table>
                  </Table.ScrollContainer>
                )}
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="dsl">
              {(() => {
                const st = c.linkedStrategyId ? strategies.find((x) => x.id === c.linkedStrategyId) : null
                return st ? <ScrollArea h={320}><Code block>{strategyDslJson(st)}</Code></ScrollArea> : <Text size="sm" c="dimmed" ta="center" py="md">DSL 없음(반려됨)</Text>
              })()}
            </Tabs.Panel>

            <Tabs.Panel value="ver">
              <Timeline active={0} bulletSize={22} lineWidth={2} reverseActive>
                {[...c.versions].reverse().map((v) => (
                  <Timeline.Item key={`${v.version}-${v.note}`} bullet={ACTOR_ICON[v.by]} title={<Group gap={6}><Text size="sm" fw={650}>v{v.version}</Text><Badge color={v.by === 'USER' ? 'teal' : 'indigo'} size="xs">{ACTOR_LABEL[v.by]}</Badge></Group>}>
                    <Text size="xs" c="dimmed">{v.at}</Text><Text size="xs">{v.note}</Text>
                  </Timeline.Item>
                ))}
              </Timeline>
            </Tabs.Panel>
          </Tabs>
        </Stack>
      )}
    </Area>
  )
}

function Backtest({ c }: { c: AiCandidate }) {
  const b = c.backtest
  if (c.status === 'CANDIDATE') return <Text size="sm" c="dimmed" ta="center" py="lg">검증 대기 — 백테스트 결과 없음</Text>
  const items: [string, ReactNode][] = [
    ['기간', b.period], ['누적수익률', <Delta key="1" value={b.totalReturn} text={formatChangeRate(b.totalReturn)} />], ['baseline 수익률', <Delta key="2" value={b.baselineReturn} text={formatChangeRate(b.baselineReturn)} />],
    ['MDD', formatPercent(b.mdd)], ['샤프', formatRatio(b.sharpe)], ['승률', formatPercent(b.winRate)], ['손익비', formatRatio(b.payoffRatio)],
    ['회전율', formatPercent(b.turnover, 0)], ['baseline 대비 초과수익', <Delta key="3" value={b.totalReturn - b.baselineReturn} text={`${b.totalReturn - b.baselineReturn > 0 ? '+' : ''}${(b.totalReturn - b.baselineReturn).toFixed(2)}%p`} />],
  ]
  return (
    <Stack gap="sm">
      {c.status === 'VALIDATING' && <Alert color="cyan" variant="light" py={6}>검증 진행 중 — 워크포워드 검증이 끝나기 전 잠정 결과입니다. 승인할 수 없습니다.</Alert>}
      <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="sm">
        {items.map(([k, v]) => <Paper key={k} p="xs"><Text size="xs" c="dimmed">{k}</Text><Text size="sm" fw={700} component="div">{v}</Text></Paper>)}
      </SimpleGrid>
      <Text size="sm" fw={650}>리스크 요약</Text>
      <List size="sm" spacing={2}>{c.riskSummary.map((r) => <List.Item key={r}>{r}</List.Item>)}</List>
    </Stack>
  )
}

function Decision({ c }: { c: AiCandidate | null }) {
  const { strategies, updateCandidate, updateStrategy } = useApp()
  const [comment, setComment] = useState('')
  const [confirm, setConfirm] = useState(false)
  if (!c) return null
  const linked = c.linkedStrategyId ? strategies.find((s) => s.id === c.linkedStrategyId) : null
  const canDecide = c.status === 'PENDING_APPROVAL' && c.humanDecision.state === 'PENDING'
  const disabledReason = c.status === 'VALIDATING' ? '검증 중이라 승인할 수 없습니다' : c.status === 'CANDIDATE' ? '검증 대기 후보라 승인할 수 없습니다' : null
  const now = FIXED_NOW.slice(0, 16)

  const decide = (state: 'APPROVED' | 'REJECTED') => {
    updateCandidate(c.id, { status: state === 'APPROVED' ? 'OPERATING' : 'REJECTED', humanDecision: { state, by: '사용자(본인)', at: now, comment: comment || null } })
    if (state === 'APPROVED' && linked) updateStrategy(linked.id, { approval: 'OPERATING', approvedAt: now.slice(0, 10), approvedBy: '사용자(본인)', engine: 'PAUSED', accountId: linked.accountId ?? 'ACC-LOCAL' })
    setConfirm(false); setComment('')
    notifications.show({ color: state === 'APPROVED' ? 'teal' : 'gray', title: state === 'APPROVED' ? '승인 완료' : '반려 완료', message: `${c.title}` })
  }
  const risk = linked?.riskLimits
  return (
    <Paper p="sm">
      <Group justify="space-between" mb="xs"><Text fw={650} size="sm">승인 · 반려 (사람만 결정)</Text><IconBrain size={16} /></Group>
      {canDecide ? (
        <Stack gap="xs">
          <Textarea label="의견" autosize minRows={2} value={comment} onChange={(e) => setComment(e.currentTarget.value)} />
          <Group gap="xs">
            <Button color="teal" leftSection={<IconCircleCheck size={14} />} onClick={() => setConfirm(true)}>승인</Button>
            <Button color="gray" variant="default" onClick={() => decide('REJECTED')}>반려</Button>
            <Text size="xs" fw={600}>승인하면 이 전략이 실시간 운영 대상이 됩니다</Text>
          </Group>
        </Stack>
      ) : (
        <Stack gap="xs">
          <Group gap="xs"><Button color="teal" disabled>승인</Button><Button variant="default" disabled>반려</Button><Text size="xs" c="dimmed">{disabledReason ?? '이미 결정된 후보입니다'}</Text></Group>
          <Divider />
          {c.humanDecision.state === 'PENDING' ? <Text size="xs" c="dimmed">결정 전 · 승인자와 시각은 승인 이력에 남습니다</Text> : (
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xs">
              <div><Text size="xs" c="dimmed">결정</Text><Text size="xs" fw={600}>{c.humanDecision.state === 'APPROVED' ? '승인' : '반려'}</Text></div>
              <div><Text size="xs" c="dimmed">승인자 · 시각</Text><Text size="xs" fw={600}>{c.humanDecision.by} · {c.humanDecision.at?.replace('T', ' ')}</Text></div>
              <div><Text size="xs" c="dimmed">의견</Text><Text size="xs">{c.humanDecision.comment ?? '-'}</Text></div>
            </SimpleGrid>
          )}
        </Stack>
      )}
      <Modal opened={confirm} onClose={() => setConfirm(false)} title="전략 승인 확인" centered>
        <Stack gap={4}>
          <Text size="sm" fw={650}>{linked?.name ?? c.title}</Text>
          <Text size="xs">대상 계좌: {ACCOUNTS.find((a) => a.id === linked?.accountId)?.name ?? '승인 후 지정(기본: 로컬 모의계좌)'}</Text>
          {risk && <Text size="xs">리스크 제한: 주문당 {formatKRW(risk.maxOrderAmount)} · 종목 비중 {risk.maxPositionWeight}% · 일 {formatInt(risk.dailyMaxOrders)}건 · 손실 한도 {risk.maxLossRate}%</Text>}
          <Text size="xs">백테스트: 누적수익률 {formatChangeRate(c.backtest.totalReturn)} · MDD {formatPercent(c.backtest.mdd)} · 샤프 {formatRatio(c.backtest.sharpe)}</Text>
          <Alert color="indigo" variant="light" py={6}>승인하면 이 전략이 실시간 운영 대상이 됩니다</Alert>
        </Stack>
        <Group justify="flex-end" mt="md"><Button variant="default" onClick={() => setConfirm(false)}>취소</Button><Button color="teal" onClick={() => decide('APPROVED')}>승인 확정</Button></Group>
      </Modal>
    </Paper>
  )
}
