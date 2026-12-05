import type { ReactNode } from 'react'
import {
  ActionIcon, Alert, Badge, Box, Breadcrumbs, Burger, Button, Drawer, Group, Indicator, Loader, NavLink, Paper, Select, SegmentedControl, Skeleton, Stack, Text,
  Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { Spotlight, spotlight, type SpotlightActionData } from '@mantine/spotlight'
import {
  IconAlertTriangle, IconBell, IconBrain, IconChartCandle, IconChartPie, IconCpu, IconDatabase, IconGitCompare, IconHistory, IconHome, IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand, IconMoon, IconNews, IconReceipt, IconRefresh, IconReportAnalytics, IconRobot, IconSearch, IconSun, IconWallet,
} from '@tabler/icons-react'
import { useApp, type DemoState, type PageKey } from './appContext'
import { ModeBadge } from './ui'
import { CONN_COLOR } from './uiUtil'
import { ACCOUNTS, COLLECTOR_STATUS, DATA_UPDATED_AT, NAV_GROUPS, NOTIFICATIONS, STOCKS } from './shared/data'
import { formatDateTime } from './shared/format'

const ICONS: Record<PageKey, ReactNode> = {
  home: <IconHome size={18} />, account: <IconWallet size={18} />, portfolio: <IconChartPie size={18} />,
  order: <IconReceipt size={18} />, history: <IconHistory size={18} />,
  strategy: <IconCpu size={18} />, compare: <IconGitCompare size={18} />, research: <IconBrain size={18} />, events: <IconNews size={18} />,
  chart: <IconChartCandle size={18} />, backtest: <IconReportAnalytics size={18} />, collector: <IconDatabase size={18} />,
}
const LEVEL_COLOR = { INFO: 'cyan', WARN: 'yellow', ERROR: 'red' } as const
const DEMO_OPTIONS = [
  { value: 'ready', label: '정상' }, { value: 'loading', label: '로딩' }, { value: 'empty', label: '빈' }, { value: 'error', label: '에러' },
]
const worstConn = () => (COLLECTOR_STATUS.sources.some((s) => s.status === 'DISCONNECTED') ? 'DISCONNECTED' : COLLECTOR_STATUS.sources.some((s) => s.status === 'DEGRADED') ? 'DEGRADED' : 'CONNECTED')

export function NavContent({ collapsed, onPick }: { collapsed: boolean; onPick?: () => void }) {
  const { page, go, strategies } = useApp()
  const pending = strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length
  const extra = (key: string): ReactNode => {
    if (collapsed) return undefined
    if (key === 'strategy' && pending > 0) return <Badge color="yellow" size="sm" circle={false}>승인 대기 {pending}</Badge>
    if (key === 'collector') return <Indicator color={CONN_COLOR[worstConn()]} size={9} processing={worstConn() !== 'CONNECTED'} position="middle-center"><span style={{ width: 9, display: 'inline-block' }} /></Indicator>
    return undefined
  }
  return (
    <Stack gap="md">
      <Box px={collapsed ? 0 : 'xs'} ta={collapsed ? 'center' : undefined}>
        {collapsed ? <Text fw={800} c="indigo">PT</Text> : (
          <>
            <Text fw={800} fz="md" lh={1.2}>Paper Trading</Text>
            <Text size="xs" c="dimmed">운영 워크스테이션</Text>
          </>
        )}
      </Box>
      {NAV_GROUPS.map((g) => (
        <Box key={g.group}>
          {!collapsed && <Text size="xs" fw={700} c="dimmed" px="xs" mb={4} tt="uppercase">{g.group}</Text>}
          {g.items.map((i) => {
            const key = i.key as PageKey
            return (
              <Tooltip key={i.key} label={i.label} position="right" disabled={!collapsed}>
                <NavLink
                  label={collapsed ? undefined : i.label}
                  aria-label={i.label}
                  leftSection={ICONS[key]}
                  rightSection={extra(i.key)}
                  active={page === key}
                  onClick={() => { go(key); onPick?.() }}
                  styles={collapsed ? { root: { justifyContent: 'center' }, section: { marginInlineEnd: 0 } } : undefined}
                />
              </Tooltip>
            )
          })}
        </Box>
      ))}
    </Stack>
  )
}

function NotificationDrawer() {
  const { demo, setDemo, readIds, markAllRead, notifOpen, setNotifOpen } = useApp()
  const items = demo === 'empty' ? [] : NOTIFICATIONS
  return (
    <Drawer opened={notifOpen} onClose={() => setNotifOpen(false)} position="right" title="알림" size="sm">
      <Group justify="space-between" mb="sm">
        <Text size="xs" c="dimmed">미읽음 {NOTIFICATIONS.filter((n) => !readIds.includes(n.id)).length}건</Text>
        <Button variant="default" onClick={markAllRead}>모두 읽음 처리</Button>
      </Group>
      {demo === 'error' && (
        <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />} title="알림을 불러오지 못했습니다" mb="sm">
          <Button size="compact-xs" variant="default" onClick={() => setDemo('ready')}>다시 시도</Button>
        </Alert>
      )}
      {demo === 'loading' ? (
        <Stack>{[0, 1, 2].map((i) => <Skeleton key={i} h={56} />)}</Stack>
      ) : items.length === 0 ? (
        <Text ta="center" c="dimmed" py="xl" size="sm">새 알림이 없습니다</Text>
      ) : (
        <Stack gap="xs">
          {items.map((n) => (
            <Paper key={n.id} p="sm" bg={readIds.includes(n.id) ? undefined : 'var(--mantine-color-indigo-light)'}>
              <Group justify="space-between" mb={2}>
                <Group gap={6}><Badge color={LEVEL_COLOR[n.level]} size="xs">{n.level}</Badge><Text fw={600} size="sm">{n.title}</Text></Group>
                <Text size="xs" c="dimmed">{formatDateTime(n.at)}</Text>
              </Group>
              <Text size="sm">{n.message}</Text>
            </Paper>
          ))}
        </Stack>
      )}
    </Drawer>
  )
}

export function Header({ title, group, navToggle, navOpened, collapsed, onCollapse }: {
  title: string; group: string; navToggle: () => void; navOpened: boolean; collapsed: boolean; onCollapse: () => void
}) {
  const app = useApp()
  const { setColorScheme } = useMantineColorScheme()
  const scheme = useComputedColorScheme('light')
  const account = ACCOUNTS.find((a) => a.id === app.accountId) ?? ACCOUNTS[0]
  const unread = NOTIFICATIONS.filter((n) => !app.readIds.includes(n.id)).length
  const running = app.strategies.filter((s) => s.engine === 'RUNNING').length
  const stopped = app.strategies.length - running
  const wide = useMediaQuery('(min-width: 62em)')

  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap">
      <Group gap="sm" wrap="nowrap">
        <Burger opened={navOpened} onClick={navToggle} hiddenFrom="sm" size="sm" aria-label="메뉴 열기" />
        <ActionIcon variant="subtle" color="gray" visibleFrom="sm" onClick={onCollapse} aria-label={collapsed ? '내비 펼치기' : '내비 접기'}>
          {collapsed ? <IconLayoutSidebarLeftExpand size={18} /> : <IconLayoutSidebarLeftCollapse size={18} />}
        </ActionIcon>
        <Breadcrumbs separator="/" separatorMargin={6}>
          <Text size="sm" c="dimmed">{group}</Text>
          <Text size="sm" fw={700}>{title}</Text>
        </Breadcrumbs>
      </Group>

      <Group gap="xs" wrap="nowrap">
        {wide && (
          <Button variant="default" leftSection={<IconSearch size={14} />} onClick={() => spotlight.open()} c="dimmed" fw={400}>
            검색 · 이동 <Text span size="xs" ml={6} c="dimmed">Ctrl K</Text>
          </Button>
        )}
        <Select
          aria-label="계좌 선택" size="xs" w={wide ? 180 : 120} allowDeselect={false} value={app.accountId}
          onChange={(v) => v && app.setAccountId(v)} data={ACCOUNTS.map((a) => ({ value: a.id, label: a.name }))}
          renderOption={({ option }) => {
            const a = ACCOUNTS.find((x) => x.id === option.value)
            return <Group justify="space-between" w="100%" wrap="nowrap"><Text size="sm">{option.label}</Text>{a && <ModeBadge mode={a.mode} />}</Group>
          }}
        />
        <Box visibleFrom="sm"><ModeBadge mode={account.mode} /></Box>
        <Tooltip label="클릭하면 전략 관리로 이동">
          <Badge component="button" leftSection={<IconRobot size={12} />} color={stopped > 0 ? 'yellow' : 'green'} variant="light" size="lg" style={{ cursor: 'pointer' }} onClick={() => app.go('strategy')} visibleFrom="md">
            엔진 실행 {running} / 정지 {stopped}
          </Badge>
        </Tooltip>
        <Tooltip label="클릭하여 새로고침">
          <UnstyledButton onClick={app.refresh} visibleFrom="xl">
            <Group gap={6} wrap="nowrap">
              <Indicator color="green" size={8} processing position="middle-start" offset={-2} inline><span style={{ width: 8, display: 'inline-block' }} /></Indicator>
              <Text size="xs" c="dimmed">데이터 {DATA_UPDATED_AT.slice(11)} 기준</Text>
            </Group>
          </UnstyledButton>
        </Tooltip>
        <ActionIcon variant="default" onClick={app.refresh} aria-label="새로고침" disabled={app.refreshing}>
          {app.refreshing ? <Loader size={14} /> : <IconRefresh size={16} />}
        </ActionIcon>
        <Indicator label={unread} size={16} disabled={unread === 0} color="red">
          <ActionIcon variant="default" onClick={() => app.setNotifOpen(true)} aria-label="알림"><IconBell size={16} /></ActionIcon>
        </Indicator>
        <ActionIcon variant="default" onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')} aria-label="테마 전환">
          {scheme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
        </ActionIcon>
        <Box visibleFrom="xl">
          <Tooltip label="영역 상태(로딩·빈·에러) 비교용 토글">
            <SegmentedControl size="xs" data={DEMO_OPTIONS} value={app.demo} onChange={(v) => app.setDemo(v as DemoState)} />
          </Tooltip>
        </Box>
      </Group>
      <NotificationDrawer />
    </Group>
  )
}

export function SearchPalette() {
  const { go } = useApp()
  const nav: SpotlightActionData[] = NAV_GROUPS.flatMap((g) =>
    g.items.map((i) => ({ id: `nav-${i.key}`, label: i.label, description: `${g.group} 화면으로 이동`, leftSection: ICONS[i.key as PageKey], onClick: () => go(i.key as PageKey) })),
  )
  const stocks: SpotlightActionData[] = STOCKS.map((s) => ({
    id: `stk-${s.code}`, label: s.name, description: `${s.code} · ${s.market} · 주문창에서 열기`, onClick: () => go('order', s.code),
  }))
  return (
    <Spotlight
      shortcut={['mod + K', '/']}
      actions={[{ group: '화면', actions: nav }, { group: '종목', actions: stocks }]}
      searchProps={{ placeholder: '화면 또는 종목명·코드 검색', leftSection: <IconSearch size={16} /> }}
      nothingFound="검색 결과가 없습니다"
      highlightQuery
      scrollable
      maxHeight={360}
    />
  )
}
