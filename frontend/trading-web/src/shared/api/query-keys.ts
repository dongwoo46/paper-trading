import type { OrderListFilter } from "./orders"

/** TanStack Query 키 한 곳, 계좌별 키는 accountId 를 포함해 계좌 전환 중 옛 응답이 새 화면을 덮지 못하게 함(EDGE-03) */
export const queryKeys = {
  accounts: ["accounts"] as const,
  kisWsHealth: ["kis-ws-health"] as const,
  subscriptionStatus: ["subscription-status"] as const,
  // 수집 현황 KIS 소스 카드, 라우팅은 모드마다 한 요청
  routingStatus: (mode: string) => ["routing-status", mode] as const,
  ingestHealth: ["orderbook-ingest-health"] as const,
  // 구독 관리, scopeKey(소스·KIS 모드)가 키에 들어가 소스 전환 중 옛 응답이 새 소스 화면을 덮지 못함
  subscriptionList: (scopeKey: string) => ["subscription-list", scopeKey] as const,
  subscriptionCatalog: (scopeKey: string, query: string, market: string) =>
    ["subscription-catalog", scopeKey, query, market] as const,
  orders: (accountId: number) => ["orders", accountId] as const,
  // «orders» 로 시작해 체결·주문 성공 때의 주문 무효화에 함께 걸림
  openOrders: (accountId: number) => ["orders", accountId, "open"] as const,
  // 주문 이력(거래 내역)은 필터 값이 키에 들어가 필터마다 다른 응답, «orders» 로 시작해 체결 때 함께 무효화
  orderHistory: (accountId: number, filter: OrderListFilter) =>
    ["orders", accountId, "history", filter] as const,
  // 행 펼침 체결 목록, 체결이 쌓이면 같이 다시 받음
  orderExecutions: (accountId: number, orderId: number) =>
    ["orders", accountId, "executions", orderId] as const,
  positions: (accountId: number) => ["positions", accountId] as const,
  accountDetail: (accountId: number) => ["account-detail", accountId] as const,
  // 계좌 카드 목록(모든 모드), 예수금이 보여 체결·주문 성공 때 함께 무효화
  accountCards: ["account-cards"] as const,
  dailyBalances: (accountId: number) => ["daily-balances", accountId] as const,
  // 연도가 키에 들어가 연도 전환 중 옛 연도 응답이 새 연도 화면을 덮지 못함
  taxSummary: (accountId: number, taxYear: number) => ["tax-summary", accountId, taxYear] as const,
  // 대사는 누를 때만 조회, 다른 계좌 결과를 현재 계좌로 오인하지 않게 계좌별 키
  kisBalance: (accountId: number) => ["kis-balance", accountId] as const,
  // 시세는 종목 기준(계좌와 무관)
  currentPrice: (ticker: string) => ["current-price", ticker] as const,
  // 종목 목록도 계좌와 무관, 국내·해외 구분과 검색어별로 따로 둠
  symbols: (scope: "kr" | "overseas", query: string) => ["symbols", scope, query] as const,
}

/** 주문 생성·취소가 바꾸는 이 계좌의 원장 값(주문 목록·포지션 수량·예수금과 홀드)과 예수금을 보이는 계좌 카드 목록 */
export const accountLedgerKeys = (accountId: number) =>
  [
    queryKeys.orders(accountId),
    queryKeys.positions(accountId),
    queryKeys.accountDetail(accountId),
    queryKeys.accountCards,
  ] as const

/** 구독 변경 성공 뒤 그 소스의 목록과 카탈로그(구독 여부 표시)를 다시 받는 키 앞부분 */
export const subscriptionInvalidationRoots = (scopeKey: string) =>
  [
    ["subscription-list", scopeKey],
    ["subscription-catalog", scopeKey],
  ] as const

/** 체결 수신 때 무효화하는 계좌별 키의 공통 앞부분, 체결은 예수금·홀드 금액도 바꿈 */
export const EXECUTION_INVALIDATION_ROOTS = [
  ["orders"],
  ["positions"],
  ["account-detail"],
  ["account-cards"],
] as const

/** 셸이 스스로 쓰는 쿼리(계좌 목록·연결 상태 폴링)의 키 앞부분, «데이터 기준» 시각에서 뺌(T3) */
export const SHELL_QUERY_ROOTS: readonly unknown[] = [
  queryKeys.accounts[0],
  queryKeys.kisWsHealth[0],
  queryKeys.subscriptionStatus[0],
]
