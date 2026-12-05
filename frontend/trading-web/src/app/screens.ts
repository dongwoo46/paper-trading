import { ChartLine, Database, History, House, Plug, Wallet, ArrowLeftRight } from "lucide-react"
import type { ComponentType } from "react"

import { AccountPage, ACCOUNT_TITLE } from "@/pages/account/account-page"
import { BrokerPage, BROKER_TITLE } from "@/pages/broker/broker-page"
import { CollectorPage, COLLECTOR_TITLE } from "@/pages/collector/collector-page"
import { HistoryPage, HISTORY_TITLE } from "@/pages/history/history-page"
import { HomePage, HOME_TITLE } from "@/pages/home/home-page"
import { OrderPage, ORDER_TITLE } from "@/pages/order/order-page"
import { PerformancePage, PERFORMANCE_TITLE } from "@/pages/performance/performance-page"

export type NavGroupId = "home" | "invest" | "performance" | "integration"

/** v3 §1 1단계 내비 그룹 순서: 홈 / 투자 / 성과 / 연동·데이터, 항목이 곧 그룹 이름인 홈은 제목 줄 없음 */
export const NAV_GROUPS: readonly { id: NavGroupId; label: string; heading: string | null }[] = [
  { id: "home", label: "홈", heading: null },
  { id: "invest", label: "투자", heading: "투자" },
  { id: "performance", label: "성과", heading: "성과" },
  { id: "integration", label: "연동·데이터", heading: "연동·데이터" },
]

export type Screen = {
  path: string
  title: string
  group: NavGroupId
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  Page: ComponentType
  /** 내비 항목 옆 상태 점의 출처와 이름표 */
  status?: { source: "broker" | "collector"; label: string }
}

export const SCREENS: readonly Screen[] = [
  { path: "/", title: HOME_TITLE, group: "home", icon: House, Page: HomePage },
  { path: "/accounts", title: ACCOUNT_TITLE, group: "invest", icon: Wallet, Page: AccountPage },
  { path: "/orders", title: ORDER_TITLE, group: "invest", icon: ArrowLeftRight, Page: OrderPage },
  { path: "/history", title: HISTORY_TITLE, group: "invest", icon: History, Page: HistoryPage },
  {
    path: "/performance",
    title: PERFORMANCE_TITLE,
    group: "performance",
    icon: ChartLine,
    Page: PerformancePage,
  },
  {
    path: "/broker",
    title: BROKER_TITLE,
    group: "integration",
    icon: Plug,
    Page: BrokerPage,
    status: { source: "broker", label: "브로커 연동 상태" },
  },
  {
    path: "/collector",
    title: COLLECTOR_TITLE,
    group: "integration",
    icon: Database,
    Page: CollectorPage,
    status: { source: "collector", label: "수집 현황 상태" },
  },
]
