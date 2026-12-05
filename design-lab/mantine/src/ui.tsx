import type { ReactNode } from 'react'
import { Alert, Badge, Button, Center, Group, Paper, Skeleton, Stack, Table, Text, UnstyledButton, Progress } from '@mantine/core'
import { IconAlertTriangle, IconArrowDown, IconArrowUp, IconSelector, IconShieldCheck } from '@tabler/icons-react'
import { useApp, type DemoState } from './appContext'
import type { ConnStatus, OrderSource, OrderStatus, Side, TradingMode } from './shared/data'
import { APPROVAL_LABEL, CONN_LABEL, ENGINE_LABEL, ORDER_SOURCE_LABEL, orderableLabel } from './shared/format'
import { CONN_COLOR, MODE_COLOR, sideColor, sideLabel, STATUS_COLOR, toneColor, type Dir } from './uiUtil'

const CLICKABLE = { cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit' } as const

export function Delta({ value, text, fw }: { value: number; text: string; fw?: number }) {
  return <Text span inherit c={toneColor(value)} fw={fw}>{text}</Text>
}

export function SideBadge({ side }: { side: Side }) {
  return <Badge color={sideColor(side).split('.')[0]} variant="light" size="sm">{sideLabel(side)}</Badge>
}
export function ModeBadge({ mode }: { mode: TradingMode }) {
  return <Badge color={MODE_COLOR[mode]} variant="light" size="sm">{mode}</Badge>
}
export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge color={STATUS_COLOR[status]} variant="light" size="sm">{status}</Badge>
}

const APPROVAL_COLOR: Record<string, string> = { CANDIDATE: 'gray', VALIDATING: 'cyan', PENDING_APPROVAL: 'yellow', OPERATING: 'teal', INACTIVE: 'dark', REJECTED: 'pink' }
const ENGINE_COLOR: Record<string, string> = { RUNNING: 'green', PAUSED: 'yellow', STOPPED: 'gray', NOT_DEPLOYED: 'gray' }

export function ApprovalBadge({ status }: { status: string }) {
  return <Badge color={APPROVAL_COLOR[status] ?? 'gray'} size="sm">{APPROVAL_LABEL[status] ?? status}</Badge>
}
export function EngineBadge({ state }: { state: string }) {
  return <Badge color={ENGINE_COLOR[state] ?? 'gray'} variant={state === 'NOT_DEPLOYED' ? 'outline' : 'light'} size="sm">{ENGINE_LABEL[state] ?? state}</Badge>
}
export function OrderableBadge({ approval, engine }: { approval: string; engine: string }) {
  const label = orderableLabel(approval, engine)
  return <Badge color={label === '주문 가능' ? 'green' : 'red'} variant={label === '주문 가능' ? 'light' : 'outline'} size="sm">{label}</Badge>
}
export function ConnBadge({ status }: { status: ConnStatus }) {
  return <Badge color={CONN_COLOR[status]} variant="dot" size="sm">{CONN_LABEL[status]}</Badge>
}
/** 주문 출처: source 가 없으면 수동 */
export function SourceBadge({ source }: { source?: OrderSource }) {
  const s = source ?? 'MANUAL'
  return <Badge color={s === 'STRATEGY' ? 'indigo' : 'gray'} variant={s === 'STRATEGY' ? 'filled' : 'light'} size="sm">{ORDER_SOURCE_LABEL[s]}</Badge>
}
/** AI·승인 원칙 고정 안내 줄 */
export function PolicyNotice({ text = 'AI는 주문을 직접 실행하지 않습니다. 승인된 전략만 운영됩니다.' }: { text?: string }) {
  return <Alert color="indigo" variant="light" icon={<IconShieldCheck size={18} />} py={8}><Text size="sm" fw={600}>{text}</Text></Alert>
}

export function Kpi({ label, value, sub, subValue, onClick, hint }: {
  label: string; value: ReactNode; sub?: ReactNode; subValue?: number; onClick?: () => void; hint?: string
}) {
  const body = (
    <Stack gap={2}>
      <Text size="xs" c="dimmed" fw={500}>{label}</Text>
      <Text fz={20} fw={700} lh={1.2}>{value}</Text>
      {sub !== undefined && <Text size="xs" c={subValue === undefined ? 'dimmed' : toneColor(subValue)}>{sub}</Text>}
      {hint && <Text size="xs" c="dimmed">{hint}</Text>}
    </Stack>
  )
  return (
    <Paper p="sm" component={onClick ? 'button' : 'div'} onClick={onClick} style={onClick ? CLICKABLE : undefined}>
      {body}
    </Paper>
  )
}

export function KpiSkeleton() {
  return <Paper p="sm"><Stack gap={6}><Skeleton h={10} w="40%" /><Skeleton h={20} w="70%" /><Skeleton h={10} w="30%" /></Stack></Paper>
}

/** 영역 본문의 4상태 처리. 제목·바깥 틀은 유지하고 본문 자리만 바꾼다. */
export function StateBody({ state, skeleton = 5, emptyText, emptyAction, onRetry, errorText = '데이터를 불러오지 못했습니다.', children }: {
  state?: DemoState; skeleton?: number; emptyText: string; emptyAction?: ReactNode; onRetry?: () => void; errorText?: string; children: ReactNode
}) {
  const app = useApp()
  const s = state ?? app.demo
  if (s === 'loading') {
    return <Stack gap={8} p="sm">{Array.from({ length: skeleton }, (_, i) => <Skeleton key={i} h={14} w={`${95 - (i % 3) * 12}%`} />)}</Stack>
  }
  if (s === 'empty') {
    return (
      <Center p="xl"><Stack align="center" gap="xs"><Text size="sm" c="dimmed">{emptyText}</Text>{emptyAction}</Stack></Center>
    )
  }
  return (
    <>
      {s === 'error' && (
        <Alert color="red" icon={<IconAlertTriangle size={16} />} m="sm" title={errorText} variant="light">
          <Button size="compact-xs" variant="default" onClick={() => { onRetry?.(); app.setDemo('ready') }}>다시 시도</Button>
        </Alert>
      )}
      {children}
    </>
  )
}

/** 제목 줄 + 본문(4상태)을 가진 영역 카드 */
export function Area({ title, extra, note, children, flush, ...body }: {
  title: ReactNode; extra?: ReactNode; note?: string; flush?: boolean
  children: ReactNode; state?: DemoState; skeleton?: number; emptyText: string; emptyAction?: ReactNode; onRetry?: () => void; errorText?: string
}) {
  return (
    <Paper>
      <Group justify="space-between" px="sm" py={8} wrap="wrap" gap="xs" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
        <Group gap="xs">
          <Text fw={650} size="sm">{title}</Text>
          {note && <Badge color="gray" variant="dot" size="xs">{note}</Badge>}
        </Group>
        {extra}
      </Group>
      <div style={flush ? undefined : { padding: 'var(--mantine-spacing-sm)' }}>
        <StateBody {...body}>{children}</StateBody>
      </div>
    </Paper>
  )
}

export function SortTh({ label, k, sortKey, dir, onSort, align = 'right' }: {
  label: string; k: string; sortKey: string; dir: Dir; onSort: (k: string) => void; align?: 'left' | 'right' | 'center'
}) {
  const active = sortKey === k
  const Icon = !active ? IconSelector : dir === 'asc' ? IconArrowUp : IconArrowDown
  return (
    <Table.Th ta={align} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <UnstyledButton onClick={() => onSort(k)} fz="inherit" fw="inherit" c={active ? 'indigo' : undefined}>
        <Group gap={2} wrap="nowrap" justify={align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start'}>
          {label}<Icon size={12} />
        </Group>
      </UnstyledButton>
    </Table.Th>
  )
}

export function RangeBar({ low, high, price }: { low: number; high: number; price: number }) {
  const pos = high === low ? 0 : Math.round(((price - low) / (high - low)) * 100)
  return <Progress value={pos} size="sm" aria-label={`52주 범위 내 ${pos}%`} />
}
