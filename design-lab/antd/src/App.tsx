import { useMemo, useState, type ReactNode } from 'react'
import {
  App as AntApp, Alert, Badge, Breadcrumb, Button, Card, ConfigProvider, Drawer, Empty, Grid, Layout, Menu, Segmented, Select, Skeleton, Space, Switch, Tag, Tooltip, Typography, theme,
} from 'antd'
import koKR from 'antd/locale/ko_KR'
import {
  ApartmentOutlined, BellOutlined, DatabaseOutlined, FundProjectionScreenOutlined, HistoryOutlined, HomeOutlined, LineChartOutlined, MenuOutlined, PieChartOutlined, ReloadOutlined, RobotOutlined, ShoppingCartOutlined, StockOutlined, SwapOutlined, ThunderboltOutlined, WalletOutlined,
} from '@ant-design/icons'
import { ACCOUNTS, AI_CANDIDATES, COLLECTOR_STATUS, DATA_UPDATED_AT, FIXED_NOW, NAV_GROUPS, NOTIFICATIONS, STRATEGIES, type AiCandidate, type Notification, type Strategy } from './shared/data'
import { formatDateTime } from './shared/format'
import { Ctx, useApp, type DemoState } from './ui/ctx'
import { ModeTag } from './ui/common'
import HomeScreen from './screens/HomeScreen'
import AccountScreen from './screens/AccountScreen'
import PortfolioScreen from './screens/PortfolioScreen'
import OrderScreen from './screens/OrderScreen'
import HistoryScreen from './screens/HistoryScreen'
import StrategyScreen from './screens/StrategyScreen'
import CompareScreen from './screens/CompareScreen'
import ResearchScreen from './screens/ResearchScreen'
import EventsScreen from './screens/EventsScreen'
import ChartScreen from './screens/ChartScreen'
import BacktestScreen from './screens/BacktestScreen'
import CollectorScreen from './screens/CollectorScreen'

const ICONS: Record<string, ReactNode> = {
  home: <HomeOutlined />, account: <WalletOutlined />, portfolio: <PieChartOutlined />, order: <ShoppingCartOutlined />, history: <HistoryOutlined />,
  strategy: <ApartmentOutlined />, compare: <SwapOutlined />, research: <RobotOutlined />, events: <ThunderboltOutlined />,
  chart: <StockOutlined />, backtest: <LineChartOutlined />, collector: <DatabaseOutlined />,
}
const LEVEL_COLOR = { INFO: 'processing', WARN: 'warning', ERROR: 'error' } as const

function Screen({ k, arg }: { k: string; arg?: string }) {
  switch (k) {
    case 'account': return <AccountScreen />
    case 'portfolio': return <PortfolioScreen />
    case 'order': return <OrderScreen initialCode={arg} />
    case 'history': return <HistoryScreen />
    case 'strategy': return <StrategyScreen initialEngine={arg} />
    case 'compare': return <CompareScreen />
    case 'research': return <ResearchScreen />
    case 'events': return <EventsScreen />
    case 'chart': return <ChartScreen initialCode={arg} />
    case 'backtest': return <BacktestScreen />
    case 'collector': return <CollectorScreen />
    default: return <HomeScreen />
  }
}

function NotificationPanel({ open, onClose, items, setItems }: { open: boolean; onClose: () => void; items: Notification[]; setItems: (n: Notification[]) => void }) {
  const { demo, setDemo } = useApp()
  return (
    <Drawer title="알림" open={open} onClose={onClose} size={420} extra={<Button size="small" onClick={() => setItems(items.map((n) => ({ ...n, read: true })))}>모두 읽음 처리</Button>}>
      {demo === 'error' && <Alert type="error" showIcon className="mb-3" title="알림을 불러오지 못했습니다" action={<Button size="small" onClick={() => setDemo('normal')}>다시 시도</Button>} />}
      {demo === 'loading' ? <Skeleton active paragraph={{ rows: 6 }} /> : (demo === 'empty' || items.length === 0)
        ? <Empty description="새 알림이 없습니다" />
        : (
          <Space orientation="vertical" className="w-full" size={8}>
            {items.map((n) => (
              <Card key={n.id} size="small" style={n.read ? { opacity: 0.7 } : undefined}>
                <div className="flex items-start justify-between gap-2">
                  <Space size={6}><Tag color={LEVEL_COLOR[n.level]} style={{ marginInlineEnd: 0 }}>{n.level}</Tag><Badge dot={!n.read}><strong>{n.title}</strong></Badge></Space>
                  {n.read ? <Typography.Text type="secondary" className="text-xs">읽음</Typography.Text> : <Button size="small" type="link" onClick={() => setItems(items.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}>읽음 처리</Button>}
                </div>
                <div className="mt-1">{n.message}</div>
                <Typography.Text type="secondary" className="text-xs">{formatDateTime(n.at)}</Typography.Text>
              </Card>
            ))}
          </Space>
        )}
    </Drawer>
  )
}

const withOrderable = (s: Strategy): Strategy => ({ ...s, orderAllowed: s.approval === 'OPERATING' && s.engine === 'RUNNING' })

function Shell({ dark, setDark }: { dark: boolean; setDark: (v: boolean) => void }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const mobile = screens.md === false
  const [route, setRoute] = useState({ key: 'home', arg: undefined as string | undefined, n: 0 })
  const [collapsed, setCollapsed] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [notiOpen, setNotiOpen] = useState(false)
  const [accountId, setAccountId] = useState(ACCOUNTS[0].id)
  const [demo, setDemo] = useState<DemoState>('normal')
  const [refreshing, setRefreshing] = useState(false)
  const [notis, setNotis] = useState<Notification[]>(NOTIFICATIONS)
  const [strategies, setStrategies] = useState<Strategy[]>(STRATEGIES)
  const [candidates, setCandidates] = useState<AiCandidate[]>(AI_CANDIDATES)
  const unread = notis.filter((n) => !n.read).length
  const account = ACCOUNTS.find((a) => a.id === accountId)!
  const pending = strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length
  const running = strategies.filter((s) => s.engine === 'RUNNING').length
  const halted = strategies.filter((s) => s.engine === 'PAUSED' || s.engine === 'STOPPED').length
  const connWorst = COLLECTOR_STATUS.sources.some((s) => s.status === 'DISCONNECTED') ? 'error' : COLLECTOR_STATUS.sources.some((s) => s.status === 'DEGRADED') ? 'warning' : 'success'

  const nav = (key: string, arg?: string) => { setRoute((r) => ({ key, arg, n: r.n + 1 })); setNavOpen(false) }
  const approveStrategy = (id: string, by: string, comment?: string) => {
    const at = FIXED_NOW.slice(0, 10)
    setStrategies((ss) => ss.map((s) => (s.id === id ? withOrderable({ ...s, approval: 'OPERATING', engine: 'RUNNING', approvedBy: by, approvedAt: at, accountId: s.accountId ?? accountId }) : s)))
    setCandidates((cs) => cs.map((c) => (c.linkedStrategyId === id ? { ...c, status: 'OPERATING', humanDecision: { state: 'APPROVED', by, at: FIXED_NOW, comment: comment ?? null } } : c)))
  }
  const deactivateStrategy = (id: string) => setStrategies((ss) => ss.map((s) => (s.id === id ? withOrderable({ ...s, approval: 'INACTIVE', engine: 'STOPPED' }) : s)))
  const toggleEngine = (id: string) => setStrategies((ss) => ss.map((s) => (s.id === id ? withOrderable({ ...s, engine: s.engine === 'RUNNING' ? 'PAUSED' : 'RUNNING' }) : s)))
  const decideCandidate = (id: string, state: 'APPROVED' | 'REJECTED', comment: string) => {
    const c = candidates.find((x) => x.id === id)
    if (!c) return
    if (state === 'APPROVED' && c.linkedStrategyId) { approveStrategy(c.linkedStrategyId, '사용자(본인)', comment); return }
    setCandidates((cs) => cs.map((x) => (x.id === id ? { ...x, status: 'REJECTED', humanDecision: { state: 'REJECTED', by: '사용자(본인)', at: FIXED_NOW, comment } } : x)))
  }

  const ctx = useMemo(() => ({ accountId, setAccountId, demo, setDemo, nav, openNoti: () => setNotiOpen(true), strategies, candidates, approveStrategy, deactivateStrategy, toggleEngine, decideCandidate }), [accountId, demo, strategies, candidates]) // eslint-disable-line react-hooks/exhaustive-deps
  const group = NAV_GROUPS.find((g) => g.items.some((i) => i.key === route.key))!
  const label = group.items.find((i) => i.key === route.key)!.label
  const refresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 900) }
  const itemLabel = (key: string, text: string): ReactNode => {
    if (key === 'strategy' && pending > 0) return <span className="flex items-center justify-between">{text}<Tag color="warning" style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '16px' }}>승인 대기 {pending}</Tag></span>
    if (key === 'collector') return <span className="flex items-center justify-between">{text}<Badge status={connWorst} /></span>
    return text
  }
  const menu = (
    <Menu mode="inline" selectedKeys={[route.key]} onClick={(e) => nav(e.key)}
      items={NAV_GROUPS.map((g) => ({ type: 'group' as const, label: g.group, children: g.items.map((i) => ({ key: i.key, label: itemLabel(i.key, i.label), icon: ICONS[i.key] })) }))} style={{ borderInlineEnd: 0 }} />
  )
  const brand = (
    <div className="px-4 py-3" style={{ borderBottom: `1px solid ${token.colorSplit}` }}>
      <div className="font-semibold" style={{ fontSize: 16 }}>{collapsed && !mobile ? 'PT' : 'Paper Trading'}</div>
      {!(collapsed && !mobile) && <Typography.Text type="secondary" className="text-xs">운영 워크스테이션</Typography.Text>}
    </div>
  )
  return (
    <Ctx.Provider value={ctx}>
      <Layout className="h-screen tabular-nums">
        {!mobile && (
          <Layout.Sider theme={dark ? 'dark' : 'light'} collapsible collapsed={collapsed} onCollapse={setCollapsed} width={240} style={{ borderInlineEnd: `1px solid ${token.colorSplit}`, overflow: 'auto' }}>
            {brand}{menu}
          </Layout.Sider>
        )}
        <Drawer placement="left" open={mobile && navOpen} onClose={() => setNavOpen(false)} size={260} styles={{ body: { padding: 0 } }} title={null}>{brand}{menu}</Drawer>
        <Layout>
          <Layout.Header className="flex items-center gap-3" style={{ background: token.colorBgContainer, borderBottom: `1px solid ${token.colorSplit}`, paddingInline: 16, height: 52, lineHeight: '52px' }}>
            {mobile && <Button type="text" icon={<MenuOutlined />} onClick={() => setNavOpen(true)} aria-label="메뉴" />}
            <div className="flex flex-col justify-center leading-tight min-w-0">
              <Breadcrumb items={[{ title: group.group }, { title: label }]} />
              <Typography.Text strong style={{ fontSize: 15 }}>{label}</Typography.Text>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <Select value={accountId} onChange={setAccountId} style={{ minWidth: mobile ? 130 : 240 }} popupMatchSelectWidth={false}
                options={ACCOUNTS.map((a) => ({ value: a.id, label: <Space>{a.name}<ModeTag mode={a.mode} /></Space> }))} />
              <ModeTag mode={account.mode} />
              {!mobile && (
                <Space size={4}>
                  <Badge status={refreshing || account.mode === 'LOCAL' ? 'warning' : 'success'} text={<Typography.Text type="secondary">데이터 {DATA_UPDATED_AT.slice(11)} 기준 ({account.mode === 'LOCAL' ? '지연' : '실시간'})</Typography.Text>} />
                  <Tooltip title="새로고침"><Button type="text" size="small" icon={<ReloadOutlined spin={refreshing} />} onClick={refresh} aria-label="새로고침" /></Tooltip>
                </Space>
              )}
              {!mobile && <Tooltip title="전략 관리로 이동"><Tag color="processing" className="cursor-pointer" style={{ marginInlineEnd: 0 }} onClick={() => nav('strategy')}>엔진 실행 {running} / 정지 {halted}</Tag></Tooltip>}
              <Badge count={unread} size="small"><Button type="text" icon={<BellOutlined />} onClick={() => setNotiOpen(true)} aria-label="알림" /></Badge>
              <Switch checked={dark} onChange={setDark} checkedChildren="다크" unCheckedChildren="라이트" />
            </div>
          </Layout.Header>
          <Layout.Content className="overflow-auto p-4">
            <div className="mb-3 flex items-center justify-end gap-2">
              <FundProjectionScreenOutlined />
              <Typography.Text type="secondary">상태 보기</Typography.Text>
              <Segmented size="small" value={demo} onChange={(v) => setDemo(v as DemoState)} options={[{ value: 'normal', label: '정상' }, { value: 'loading', label: '로딩' }, { value: 'empty', label: '빈' }, { value: 'error', label: '에러' }]} />
            </div>
            <Screen key={route.n} k={route.key} arg={route.arg} />
          </Layout.Content>
        </Layout>
        <NotificationPanel open={notiOpen} onClose={() => setNotiOpen(false)} items={notis} setItems={setNotis} />
      </Layout>
    </Ctx.Provider>
  )
}

export default function App() {
  const [dark, setDark] = useState(false)
  return (
    <ConfigProvider locale={koKR} theme={{
      algorithm: [dark ? theme.darkAlgorithm : theme.defaultAlgorithm, theme.compactAlgorithm],
      token: { borderRadius: 4, fontSize: 13 },
      components: { Card: { headerFontSize: 14 }, Table: { headerSplitColor: 'transparent' }, Statistic: { contentFontSize: 20 } },
    }}>
      <AntApp><Shell dark={dark} setDark={setDark} /></AntApp>
    </ConfigProvider>
  )
}
