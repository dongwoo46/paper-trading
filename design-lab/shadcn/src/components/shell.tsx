import { useEffect, useState, type ReactNode } from 'react'
import { useTheme } from 'next-themes'
import { Activity, ArrowLeftRight, Bell, Bot, ChartCandlestick, ChartPie, FlaskConical, History, House, Moon, Newspaper, RefreshCw, Scale, SlidersHorizontal, Sparkles, Sun, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp, type PageKey, type RegionState } from '@/lib/app-context'
import { ACCOUNTS, COLLECTOR_STATUS, DATA_UPDATED_AT, NAV_GROUPS, NOTIFICATIONS, STOCKS, STRATEGIES, type ConnStatus } from '@/shared/data'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger } from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { ConnDot, ModeBadge } from '@/components/kit'
import { formatDateTime } from '@/shared/format'

const ICONS: Record<string, LucideIcon> = {
  home: House,
  account: Wallet,
  portfolio: ChartPie,
  order: ArrowLeftRight,
  history: History,
  strategy: Bot,
  compare: Scale,
  research: Sparkles,
  events: Newspaper,
  chart: ChartCandlestick,
  backtest: FlaskConical,
  collector: Activity,
}

const PENDING_APPROVAL = STRATEGIES.filter((s) => s.approval === 'PENDING_APPROVAL').length
const CONN_ORDER: ConnStatus[] = ['DISCONNECTED', 'DEGRADED', 'CONNECTED']
const COLLECTOR_WORST = CONN_ORDER.find((c) => COLLECTOR_STATUS.sources.some((s) => s.status === c)) ?? 'CONNECTED'

const LABELS = Object.fromEntries(NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.key, { label: i.label, group: g.group }]))) as Record<string, { label: string; group: string }>

function AppSidebar() {
  const { page, nav } = useApp()
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b">
        <div className="flex items-center gap-2 px-1 py-1">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">PT</div>
          <div className="grid leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold">Paper Trading</span>
            <span className="text-xs text-muted-foreground">운영 워크스테이션</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {NAV_GROUPS.map((g) => (
          <SidebarGroup key={g.group}>
            <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((i) => {
                  const Icon = ICONS[i.key]
                  return (
                    <SidebarMenuItem key={i.key}>
                      <SidebarMenuButton isActive={page === i.key} tooltip={i.label} onClick={() => nav(i.key as PageKey)}>
                        <Icon />
                        <span>{i.label}</span>
                      </SidebarMenuButton>
                      {i.key === 'strategy' && PENDING_APPROVAL > 0 && <SidebarMenuBadge title="승인 대기">승인 대기 {PENDING_APPROVAL}</SidebarMenuBadge>}
                      {i.key === 'collector' && (
                        <SidebarMenuBadge>
                          <ConnDot status={COLLECTOR_WORST} />
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

function AccountSwitcher() {
  const { accountId, setAccountId } = useApp()
  const acc = ACCOUNTS.find((a) => a.id === accountId)!
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="max-w-52 justify-start" />}>
          <span className="truncate">{acc.name}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>계좌 선택</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={accountId} onValueChange={setAccountId}>
              {ACCOUNTS.map((a) => (
                <DropdownMenuRadioItem key={a.id} value={a.id}>
                  <span className="flex-1">{a.name}</span>
                  <ModeBadge mode={a.mode} />
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <ModeBadge mode={acc.mode} />
    </>
  )
}

function RefreshStamp() {
  const { refreshing, refresh, regionState } = useApp()
  const delayed = regionState === 'error'
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={refresh} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted">
        <span className={cn('size-1.5 rounded-full', delayed ? 'bg-warn' : 'bg-chart-4')} />
        {refreshing ? '갱신 중...' : `데이터 ${DATA_UPDATED_AT.slice(11)} 기준`}
        <span className="hidden sm:inline">· {delayed ? '지연' : '실시간'}</span>
      </button>
      <Button variant="ghost" size="icon-sm" aria-label="새로고침" onClick={refresh} disabled={refreshing}>
        <RefreshCw className={cn(refreshing && 'animate-spin')} />
      </Button>
    </div>
  )
}

const LEVEL_STYLE = { INFO: 'outline', WARN: 'secondary', ERROR: 'destructive' } as const

function EngineChip() {
  const { nav } = useApp()
  const running = STRATEGIES.filter((s) => s.engine === 'RUNNING').length
  const stopped = STRATEGIES.filter((s) => s.engine === 'PAUSED' || s.engine === 'STOPPED').length
  return (
    <Button variant="outline" size="sm" className="hidden lg:inline-flex" onClick={() => nav('strategy')}>
      <span className="size-1.5 rounded-full bg-chart-4" />
      엔진 실행 {running} / 정지 {stopped}
    </Button>
  )
}

function NotificationPanel() {
  const { regionState, notifOpen, setNotifOpen } = useApp()
  const [readIds, setReadIds] = useState<string[]>(() => NOTIFICATIONS.filter((n) => n.read).map((n) => n.id))
  const unread = NOTIFICATIONS.filter((n) => !readIds.includes(n.id)).length
  const list = regionState === 'empty' ? [] : NOTIFICATIONS
  return (
    <Sheet open={notifOpen} onOpenChange={setNotifOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon-sm" aria-label="알림" className="relative" />}>
        <Bell />
        {unread > 0 && <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-white">{unread}</span>}
      </SheetTrigger>
      <SheetContent className="w-96 sm:max-w-96">
        <SheetHeader>
          <SheetTitle>알림</SheetTitle>
          <SheetDescription>미읽음 {unread}건</SheetDescription>
        </SheetHeader>
        <div className="grid gap-3 overflow-y-auto px-4 pb-4">
          {regionState === 'error' && (
            <Alert variant="destructive">
              <AlertDescription>알림을 불러오지 못했습니다.</AlertDescription>
            </Alert>
          )}
          <div className="flex justify-end">
            <Button size="xs" variant="outline" disabled={unread === 0} onClick={() => setReadIds(NOTIFICATIONS.map((n) => n.id))}>
              모두 읽음 처리
            </Button>
          </div>
          {regionState === 'loading' ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">새 알림이 없습니다</p>
          ) : (
            list.map((n) => (
              <div key={n.id} className={cn('grid gap-1 rounded-lg border p-3', !readIds.includes(n.id) && 'bg-muted/50')}>
                <div className="flex items-center gap-2">
                  <Badge variant={LEVEL_STYLE[n.level]}>{n.level}</Badge>
                  <span className="font-medium">{n.title}</span>
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">{formatDateTime(n.at)}</span>
                </div>
                <p className="text-muted-foreground">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  return (
    <Button variant="ghost" size="icon-sm" aria-label="테마 전환" onClick={() => setTheme(dark ? 'light' : 'dark')}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  )
}

const STATE_LABEL: Record<RegionState, string> = { ready: '정상', loading: '로딩', empty: '빈 상태', error: '에러' }

/** 비교용: 모든 영역의 4상태를 한 곳에서 전환 */
function StateDemo() {
  const { regionState, setRegionState } = useApp()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant={regionState === 'ready' ? 'ghost' : 'secondary'} size="sm" />}>
        <SlidersHorizontal />
        <span className="hidden lg:inline">상태: {STATE_LABEL[regionState]}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>영역 상태 데모</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup value={regionState} onValueChange={(v) => setRegionState(v as RegionState)}>
            {(Object.keys(STATE_LABEL) as RegionState[]).map((s) => (
              <DropdownMenuRadioItem key={s} value={s}>
                {STATE_LABEL[s]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Ctrl/⌘+K 팔레트: 화면·종목 바로가기 */
function CommandPalette() {
  const { nav } = useApp()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const go = (fn: () => void) => {
    fn()
    setOpen(false)
  }
  return (
    <>
      <Button variant="outline" size="sm" className="hidden text-muted-foreground md:inline-flex" onClick={() => setOpen(true)}>
        검색
        <kbd className="rounded border px-1 text-[10px]">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <Command>
          <CommandInput placeholder="화면 또는 종목 검색" />
          <CommandList>
            <CommandEmpty>검색 결과가 없습니다</CommandEmpty>
            <CommandGroup heading="화면">
              {NAV_GROUPS.flatMap((g) => g.items).map((i) => (
                <CommandItem key={i.key} value={i.label} onSelect={() => go(() => nav(i.key as PageKey))}>
                  {i.label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="종목 (차트)">
              {STOCKS.map((s) => (
                <CommandItem key={s.code} value={`${s.name} ${s.code}`} onSelect={() => go(() => nav('chart', { code: s.code }))}>
                  {s.name} <span className="text-muted-foreground">{s.code}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { page } = useApp()
  const meta = LABELS[page]
  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <AppSidebar />
      <SidebarInset className="min-h-0 min-w-0">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs text-muted-foreground">{meta.group} /</span>
            <h1 className="text-sm font-semibold">{meta.label}</h1>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <CommandPalette />
            <AccountSwitcher />
            <Separator orientation="vertical" className="mx-1 hidden h-5 md:block" />
            <RefreshStamp />
            <EngineChip />
            <NotificationPanel />
            <StateDemo />
            <ThemeToggle />
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-3">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
