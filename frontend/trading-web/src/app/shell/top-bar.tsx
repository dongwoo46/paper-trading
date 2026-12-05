import { MenuIcon } from "lucide-react"
import { useLocation } from "react-router"

import { Button } from "@/shared/ui/button"

import { NAV_GROUPS, SCREENS } from "../screens"
import { AccountSelect } from "./account-select"
import { DataBasis } from "./data-basis"
import { ThemeSelect } from "./theme-select"

// v2 §1-6: 현재 화면 위치, 홈은 그룹과 이름이 같아 한 번만
function currentLocationLabel(pathname: string): string {
  const screen = SCREENS.find((candidate) => candidate.path === pathname)
  if (screen === undefined) return ""
  const heading = NAV_GROUPS.find((group) => group.id === screen.group)?.heading ?? null
  return heading === null ? screen.title : `${heading} · ${screen.title}`
}

export function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { pathname } = useLocation()

  return (
    <header className="flex flex-wrap items-center gap-3 border-b px-4 py-2">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label="메뉴 열기"
        onClick={onOpenMenu}
      >
        <MenuIcon aria-hidden />
      </Button>
      <p className="text-sm text-muted-foreground">{currentLocationLabel(pathname)}</p>
      <div className="ml-auto flex flex-wrap items-center gap-4">
        <AccountSelect />
        <DataBasis />
        <ThemeSelect />
      </div>
    </header>
  )
}
