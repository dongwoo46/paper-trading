import { lazy, Suspense } from 'react'
import { ThemeProvider } from 'next-themes'
import { AppProvider, useApp, type PageKey } from '@/lib/app-context'
import { AppShell } from '@/components/shell'
import { Skeleton } from '@/components/ui/skeleton'
import { Toaster } from '@/components/ui/sonner'

const load = (importer: () => Promise<Record<string, React.ComponentType>>, name: string) => lazy(() => importer().then((m) => ({ default: m[name] })))

const SCREENS: Record<PageKey, React.ComponentType> = {
  home: load(() => import('@/screens/HomeScreen'), 'HomeScreen'),
  account: load(() => import('@/screens/AccountScreen'), 'AccountScreen'),
  portfolio: load(() => import('@/screens/PortfolioScreen'), 'PortfolioScreen'),
  order: load(() => import('@/screens/OrderScreen'), 'OrderScreen'),
  history: load(() => import('@/screens/HistoryScreen'), 'HistoryScreen'),
  strategy: load(() => import('@/screens/StrategyScreen'), 'StrategyScreen'),
  compare: load(() => import('@/screens/CompareScreen'), 'CompareScreen'),
  research: load(() => import('@/screens/ResearchScreen'), 'ResearchScreen'),
  events: load(() => import('@/screens/EventsScreen'), 'EventsScreen'),
  chart: load(() => import('@/screens/ChartScreen'), 'ChartScreen'),
  backtest: load(() => import('@/screens/BacktestScreen'), 'BacktestScreen'),
  collector: load(() => import('@/screens/CollectorScreen'), 'CollectorScreen'),
}

function Screen() {
  const { page } = useApp()
  const Current = SCREENS[page]
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Current />
    </Suspense>
  )
}

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange>
      <AppProvider>
        <AppShell>
          <Screen />
        </AppShell>
        <Toaster />
      </AppProvider>
    </ThemeProvider>
  )
}
