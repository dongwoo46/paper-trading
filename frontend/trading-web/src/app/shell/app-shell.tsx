import { useState } from "react"
import { Outlet } from "react-router"

import { NavDrawer } from "./nav-drawer"
import { SideNav } from "./side-nav"
import { TopBar } from "./top-bar"

/** 3분할 셸: 좌측 내비 · 상단 바 · 본문(본문만 스크롤) */
export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="flex h-svh">
      <SideNav collapsed={collapsed} onToggleCollapsed={() => setCollapsed((value) => !value)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMenu={() => setDrawerOpen(true)} />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
      <NavDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  )
}
