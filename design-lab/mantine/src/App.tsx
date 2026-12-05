import { useState, type ReactNode } from 'react'
import { AppShell, Drawer } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useApp, type PageKey } from './appContext'
import { Header, NavContent, SearchPalette } from './Shell'
import { NAV_GROUPS } from './shared/data'
import AccountScreen from './screens/AccountScreen'
import BacktestScreen from './screens/BacktestScreen'
import CollectorScreen from './screens/CollectorScreen'
import CompareScreen from './screens/CompareScreen'
import EventsScreen from './screens/EventsScreen'
import ResearchScreen from './screens/ResearchScreen'
import StrategyScreen from './screens/StrategyScreen'
import ChartScreen from './screens/ChartScreen'
import HistoryScreen from './screens/HistoryScreen'
import HomeScreen from './screens/HomeScreen'
import OrderScreen from './screens/OrderScreen'
import PortfolioScreen from './screens/PortfolioScreen'

const SCREENS: Record<PageKey, ReactNode> = {
  home: <HomeScreen />, account: <AccountScreen />, portfolio: <PortfolioScreen />,
  order: <OrderScreen />, history: <HistoryScreen />,
  strategy: <StrategyScreen />, compare: <CompareScreen />, research: <ResearchScreen />, events: <EventsScreen />,
  chart: <ChartScreen />, backtest: <BacktestScreen />, collector: <CollectorScreen />,
}

export default function App() {
  const { page } = useApp()
  const [drawer, drawerCtl] = useDisclosure(false)
  const [collapsed, setCollapsed] = useState(false)
  const group = NAV_GROUPS.find((g) => g.items.some((i) => i.key === page))
  const item = group?.items.find((i) => i.key === page)

  return (
    <AppShell
      header={{ height: 52 }}
      navbar={{ width: collapsed ? 64 : 224, breakpoint: 'sm', collapsed: { mobile: true } }}
      padding="md"
      transitionDuration={150}
    >
      <AppShell.Header>
        <Header
          title={item?.label ?? ''} group={group?.group ?? ''} navOpened={drawer} navToggle={drawerCtl.toggle}
          collapsed={collapsed} onCollapse={() => setCollapsed((c) => !c)}
        />
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <NavContent collapsed={collapsed} />
      </AppShell.Navbar>
      <Drawer opened={drawer} onClose={drawerCtl.close} size="xs" hiddenFrom="sm" title="메뉴">
        <NavContent collapsed={false} onPick={drawerCtl.close} />
      </Drawer>
      <AppShell.Main bg="var(--mantine-color-body)">{SCREENS[page]}</AppShell.Main>
      <SearchPalette />
    </AppShell>
  )
}
