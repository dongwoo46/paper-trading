import { canSyncCatalog, type SubscriptionSourceId } from "@/shared/api/subscription-sources"
import { Button } from "@/shared/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu"

/** 일봉 일괄 수집은 일봉을 모으는 두 소스에만 있음(quant-worker provider) */
export const DAILY_COLLECT_SOURCES = ["pykrx", "yfinance"] as const
export type DailyCollectSource = (typeof DAILY_COLLECT_SOURCES)[number]

export const isDailyCollectSource = (source: SubscriptionSourceId): source is DailyCollectSource =>
  (DAILY_COLLECT_SOURCES as readonly string[]).includes(source)

type ActionsMenuProps = {
  source: SubscriptionSourceId
  /** 다른 작업이 도는 중이면 메뉴를 막음 */
  busy: boolean
  /** 일괄 수집 대상(구독 중 종목) 수, 목록을 아직 못 받았으면 null */
  collectTargetCount: number | null
  onSync: () => void
  onCollect: () => void
}

/** «작업» 메뉴(v3 §8-2): 소스에 있는 작업만 항목으로 둠, 항목이 하나도 없는 소스(KIS)에는 메뉴 자체가 없음 */
export function ActionsMenu({ source, busy, collectTargetCount, onSync, onCollect }: ActionsMenuProps) {
  const canSync = canSyncCatalog(source)
  const canCollect = isDailyCollectSource(source)
  if (!canSync && !canCollect) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" disabled={busy} />}>
        작업
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canSync && <DropdownMenuItem onClick={onSync}>카탈로그 동기화</DropdownMenuItem>}
        {canCollect && (
          <DropdownMenuItem disabled={!collectTargetCount} onClick={onCollect}>
            일봉 일괄 수집
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
