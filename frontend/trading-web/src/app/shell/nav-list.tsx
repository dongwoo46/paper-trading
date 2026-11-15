import { NavLink } from "react-router"
import { cn } from "cn"

import { useConnectionStatus } from "@/features/connection-status/use-connection-status"
import { StatusDot } from "@/shared/ui/status-dot"

import { NAV_GROUPS, SCREENS } from "../screens"

type NavListProps = {
  /** 접힘이면 항목 글자는 보조 기기 전용으로만 남김 */
  collapsed?: boolean
  onNavigate?: () => void
}

/** 내비 그룹·항목·상태 점, 좌측 내비와 서랍이 같이 씀 */
export function NavList({ collapsed = false, onNavigate }: NavListProps) {
  const connection = useConnectionStatus()

  return (
    <div className="flex flex-col gap-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.id} role="group" aria-label={group.label} className="flex flex-col gap-1">
          {group.heading !== null && (
            <p className={cn("px-3 text-xs text-muted-foreground", collapsed && "sr-only")}>
              {group.heading}
            </p>
          )}
          <ul className="flex flex-col gap-0.5">
            {SCREENS.filter((screen) => screen.group === group.id).map((screen) => (
              <li key={screen.path} className="flex items-center gap-2 pr-3">
                <NavLink
                  to={screen.path}
                  end
                  onClick={onNavigate}
                  className="flex flex-1 items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium"
                >
                  <screen.icon aria-hidden className="size-4 shrink-0" />
                  <span className={cn(collapsed && "sr-only")}>{screen.title}</span>
                </NavLink>
                {screen.status && (
                  <StatusDot
                    state={connection[screen.status.source]}
                    label={screen.status.label}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
