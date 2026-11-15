import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/shared/ui/button"

import { Brand } from "./brand"
import { NavList } from "./nav-list"

type SideNavProps = {
  collapsed: boolean
  onToggleCollapsed: () => void
}

/** 768px 이상의 좌측 내비, 좁은 폭에서는 숨고 서랍이 대신함 */
export function SideNav({ collapsed, onToggleCollapsed }: SideNavProps) {
  const ToggleIcon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon

  return (
    <nav
      aria-label="주 메뉴"
      className={cn(
        "hidden shrink-0 flex-col gap-4 overflow-y-auto border-r bg-sidebar py-4 text-sidebar-foreground md:flex",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <Brand collapsed={collapsed} />
      <NavList collapsed={collapsed} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mx-3 mt-auto self-start"
        aria-expanded={!collapsed}
        aria-label={collapsed ? "내비 펼치기" : "내비 접기"}
        onClick={onToggleCollapsed}
      >
        <ToggleIcon aria-hidden />
      </Button>
    </nav>
  )
}
