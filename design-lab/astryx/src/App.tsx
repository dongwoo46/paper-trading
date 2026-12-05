import { useCallback, useMemo, useState } from 'react'
import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { AppShell } from '@astryxdesign/core/AppShell'
import { Badge } from '@astryxdesign/core/Badge'
import { Banner } from '@astryxdesign/core/Banner'
import { Icon } from '@astryxdesign/core/Icon'
import { Button } from '@astryxdesign/core/Button'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Popover } from '@astryxdesign/core/Popover'
import { Selector } from '@astryxdesign/core/Selector'
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav'
import { Skeleton } from '@astryxdesign/core/Skeleton'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { ToggleButton, ToggleButtonGroup } from '@astryxdesign/core/ToggleButton'
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav'
import { ACCOUNTS, COLLECTOR_STATUS, DATA_UPDATED_AT, NAV_GROUPS, NOTIFICATIONS, STRATEGIES, type Strategy } from './shared/data'
import { formatDateTime } from './shared/format'
import { AppContext, type DemoState, type NavParams, type ScreenKey } from './ui/app-context'
import { BellIcon, RefreshIcon, letterIcon } from './ui/icons'
import { ConnDot, ModeToken } from './ui/common'
import { HomeScreen } from './screens/HomeScreen'
import { AccountScreen } from './screens/AccountScreen'
import { PortfolioScreen } from './screens/PortfolioScreen'
import { OrderScreen } from './screens/OrderScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { StrategyScreen } from './screens/StrategyScreen'
import { CompareScreen } from './screens/CompareScreen'
import { ResearchScreen } from './screens/ResearchScreen'
import { EventsScreen } from './screens/EventsScreen'
import { ChartScreen } from './screens/ChartScreen'
import { BacktestScreen } from './screens/BacktestScreen'
import { CollectorScreen } from './screens/CollectorScreen'

const SCREENS: Record<ScreenKey, () => React.JSX.Element> = {
  home: HomeScreen,
  account: AccountScreen,
  portfolio: PortfolioScreen,
  order: OrderScreen,
  history: HistoryScreen,
  strategy: StrategyScreen,
  compare: CompareScreen,
  research: ResearchScreen,
  events: EventsScreen,
  chart: ChartScreen,
  backtest: BacktestScreen,
  collector: CollectorScreen,
}
const ICONS = Object.fromEntries(NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.key, letterIcon(i.label[0])])))

export default function App() {
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const [accountId, setAccountId] = useState(ACCOUNTS[0].id)
  const [screen, setScreen] = useState<ScreenKey>('home')
  const [params, setParams] = useState<NavParams>({})
  const [demo, setDemo] = useState<DemoState>('normal')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshTick, setTick] = useState(0)
  const [notifications, setNotifications] = useState(NOTIFICATIONS)
  const [notiOpen, setNotiOpen] = useState(false)
  const [strategies, setStrategies] = useState<Strategy[]>(STRATEGIES)
  const patchStrategy = useCallback((id: string, patch: Partial<Strategy>) => {
    setStrategies((all) => all.map((x) => (x.id === id ? { ...x, ...patch, orderAllowed: (patch.approval ?? x.approval) === 'OPERATING' && (patch.engine ?? x.engine) === 'RUNNING' } : x)))
  }, [])
  const account = ACCOUNTS.find((a) => a.id === accountId)!

  const nav = useCallback((s: ScreenKey, p: NavParams = {}) => {
    setScreen(s)
    setParams(p)
  }, [])
  const refresh = useCallback(() => {
    setRefreshing(true)
    window.setTimeout(() => {
      setRefreshing(false)
      setTick((t) => t + 1)
    }, 900)
  }, [])
  const ctx = useMemo(
    () => ({ accountId, account, setAccountId, mode, setMode, screen, params, nav, demo, setDemo, refreshing, refresh, refreshTick, strategies, patchStrategy, notifications, setNotifications, openNotifications: () => setNotiOpen(true) }),
    [accountId, account, mode, screen, params, nav, demo, refreshing, refresh, refreshTick, strategies, patchStrategy, notifications],
  )
  const group = NAV_GROUPS.find((g) => g.items.some((i) => i.key === screen))!
  const title = group.items.find((i) => i.key === screen)!.label
  const Screen = SCREENS[screen]
  const unread = notifications.filter((n) => !n.read).length
  const live = demo !== 'error'
  const pendingApproval = strategies.filter((x) => x.approval === 'PENDING_APPROVAL').length
  const engineRunning = strategies.filter((x) => x.engine === 'RUNNING').length
  const engineStopped = strategies.filter((x) => x.engine === 'PAUSED' || x.engine === 'STOPPED').length
  const connWorst = COLLECTOR_STATUS.sources.some((x) => x.status === 'DISCONNECTED') ? 'DISCONNECTED' : COLLECTOR_STATUS.sources.some((x) => x.status === 'DEGRADED') ? 'DEGRADED' : 'CONNECTED'

  return (
    <Theme theme={neutralTheme} mode={mode}>
      <AppContext.Provider value={ctx}>
        <AppShell
          sideNav={
            <SideNav
              collapsible
              header={<SideNavHeading heading="Paper Trading" subheading="운영 워크스테이션" />}
              footer={
                <VStack padding={2}>
                  <Selector
                    size="sm"
                    label="상태 보기 (데모)"
                    value={demo}
                    onChange={(v: string) => setDemo(v as DemoState)}
                    options={[
                      { value: 'normal', label: '정상' },
                      { value: 'loading', label: '로딩' },
                      { value: 'empty', label: '빈 상태' },
                      { value: 'error', label: '에러' },
                    ]}
                  />
                </VStack>
              }
            >
              {NAV_GROUPS.map((g) => (
                <SideNavSection key={g.group} title={g.group}>
                  {g.items.map((i) => (
                    <SideNavItem
                      key={i.key}
                      label={i.label}
                      icon={ICONS[i.key]}
                      isSelected={screen === i.key}
                      onClick={() => nav(i.key as ScreenKey)}
                      endContent={
                        i.key === 'strategy' && pendingApproval > 0 ? (
                          <Badge variant="warning" label={`승인 대기 ${pendingApproval}`} />
                        ) : i.key === 'collector' ? (
                          <ConnDot status={connWorst} />
                        ) : undefined
                      }
                    />
                  ))}
                </SideNavSection>
              ))}
            </SideNav>
          }
          topNav={
            <TopNav
              heading={<TopNavHeading superheading={group.group} heading={title} />}
              endContent={
                <HStack gap={3} vAlign="center">
                  <Selector
                    size="sm"
                    variant="secondary"
                    label="계좌 선택"
                    isLabelHidden
                    value={accountId}
                    onChange={(v: string) => setAccountId(v)}
                    options={ACCOUNTS.map((a) => ({ value: a.id, label: a.name, description: a.mode }))}
                    width={210}
                  />
                  <ModeToken mode={account.mode} />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={refresh}
                    label={`데이터 ${DATA_UPDATED_AT.slice(11)} 기준 · ${live ? '실시간' : '지연'}`}
                    icon={<StatusDot variant={live ? 'success' : 'warning'} label={live ? '실시간' : '지연'} />}
                  />
                  <IconButton label="데이터 새로고침" icon={<Icon icon={RefreshIcon} />} variant="ghost" size="sm" isLoading={refreshing} onClick={refresh} />
                  <Button size="sm" variant="ghost" label={`엔진 실행 ${engineRunning} / 정지 ${engineStopped}`} onClick={() => nav('strategy')} />
                  <Popover
                    isOpen={notiOpen}
                    onOpenChange={setNotiOpen}
                    label="알림"
                    placement="below"
                    alignment="end"
                    width={360}
                    content={<NotificationPanel />}
                  >
                    <IconButton label={`알림 (미읽음 ${unread}건)`} icon={<Icon icon={BellIcon} />} variant="ghost" size="sm" />
                  </Popover>
                  {unread > 0 && <Badge variant="error" label={String(unread)} />}
                  <ToggleButtonGroup label="테마" value={mode} onChange={(v) => v && setMode(v as 'light' | 'dark')}>
                    <ToggleButton size="sm" value="light" label="라이트" />
                    <ToggleButton size="sm" value="dark" label="다크" />
                  </ToggleButtonGroup>
                </HStack>
              }
            />
          }
        >
          <Screen />
        </AppShell>
      </AppContext.Provider>
    </Theme>
  )

  function NotificationPanel() {
    return (
      <VStack gap={2}>
        <HStack hAlign="between" vAlign="center">
          <Text weight="semibold">알림</Text>
          <HStack gap={1}>
            <Button size="sm" variant="ghost" label="읽음 처리" isDisabled={unread === 0} onClick={() => setNotifications(notifications.map((n) => ({ ...n, read: true })))} />
            <Button size="sm" variant="ghost" label="비우기" onClick={() => setNotifications([])} />
          </HStack>
        </HStack>
        {demo === 'error' && <Banner status="error" title="알림을 불러오지 못했습니다" endContent={<Button size="sm" label="다시 시도" onClick={() => setDemo('normal')} />} />}
        {demo === 'loading' ? (
          <VStack gap={2}>{[0, 1, 2].map((i) => <Skeleton key={i} height={44} index={i} />)}</VStack>
        ) : demo === 'empty' || notifications.length === 0 ? (
          <EmptyState isCompact title="새 알림이 없습니다" />
        ) : (
          <VStack gap={2}>
            {notifications.map((n) => (
              <VStack key={n.id} gap={0.5}>
                <HStack gap={2} vAlign="center">
                  <StatusDot variant={n.level === 'ERROR' ? 'error' : n.level === 'WARN' ? 'warning' : 'accent'} label={n.level} />
                  <Text weight={n.read ? 'normal' : 'semibold'}>{n.title}</Text>
                </HStack>
                <Text type="supporting">{n.message}</Text>
                <Text type="supporting">{formatDateTime(n.at)}</Text>
              </VStack>
            ))}
          </VStack>
        )}
      </VStack>
    )
  }
}
