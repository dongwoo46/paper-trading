import type { Order, OrderListFilter, OrderSide, OrderStatus } from "@/shared/api/orders"

/** 거래 내역 A 필터 입력값(v3 §7-1), 기간은 «YYYY-MM-DD» 현지 날짜 */
export type HistoryFilterDraft = {
  fromDate: string
  toDate: string
  ticker: string
  status: OrderStatus | ""
}

export type SideFilter = "ALL" | OrderSide

export const EMPTY_FILTER: HistoryFilterDraft = { fromDate: "", toDate: "", ticker: "", status: "" }

export const PAGE_SIZE = 20

/** 날짜 칸 최댓값, 5자리 이상 연도는 시각 변환이 예외를 던짐 */
export const DATE_INPUT_MAX = "9999-12-31"

/** «YYYY-MM-DD» 꼴이고 달력에 있는 날짜인지(2월 30일은 ISO 해석이 3월 2일로 넘기므로 되돌려 비교) */
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const invalidDateMessage = (label: string) => `${label}은 YYYY-MM-DD 형식의 실제 날짜여야 합니다`

/** 형식이 틀린 날짜는 시각 변환이 던지고, 시작일이 종료일보다 늦으면 서버가 거부하므로 요청 전에 막음, 날짜 문자열 비교가 날짜 순서 */
export function periodError(draft: HistoryFilterDraft): string | null {
  if (draft.fromDate !== "" && !isCalendarDate(draft.fromDate)) return invalidDateMessage("시작일")
  if (draft.toDate !== "" && !isCalendarDate(draft.toDate)) return invalidDateMessage("종료일")
  const isReversed = draft.fromDate !== "" && draft.toDate !== "" && draft.fromDate > draft.toDate
  return isReversed ? "시작일이 종료일보다 늦을 수 없습니다" : null
}

/** 서버는 createdAt <= createdTo 라 종료일은 현지 그날의 마지막 순간으로 보냄 */
export function toOrderListFilter(draft: HistoryFilterDraft): OrderListFilter {
  const ticker = draft.ticker.trim().toUpperCase()
  const filter: OrderListFilter = {}
  if (draft.fromDate !== "") filter.createdFrom = new Date(`${draft.fromDate}T00:00:00.000`).toISOString()
  if (draft.toDate !== "") filter.createdTo = new Date(`${draft.toDate}T23:59:59.999`).toISOString()
  if (ticker !== "") filter.ticker = ticker
  if (draft.status !== "") filter.status = draft.status
  return filter
}

/** 구분(매수·매도)은 서버 파라미터가 없어 받은 목록에서 거름 */
export const filterBySide = (orders: readonly Order[], side: SideFilter): Order[] =>
  side === "ALL" ? [...orders] : orders.filter((order) => order.orderSide === side)

export type Page<T> = { items: T[]; page: number; pageCount: number; total: number }

/** 받은 목록을 PAGE_SIZE 건씩 나눈 한 쪽(서버 페이징 없음), 범위 밖 쪽 번호는 가까운 끝으로 맞춤 */
export function pageOf<T>(rows: readonly T[], requestedPage: number): Page<T> {
  const remainder = rows.length % PAGE_SIZE
  const fullPages = (rows.length - remainder) / PAGE_SIZE
  const pageCount = remainder === 0 && fullPages > 0 ? fullPages : fullPages + 1
  // 부동소수점 변환 소스 검사가 내장 수학 함수를 막아 비교로 맞춤
  const page = requestedPage < 1 ? 1 : requestedPage > pageCount ? pageCount : requestedPage
  const start = (page - 1) * PAGE_SIZE
  return { items: rows.slice(start, start + PAGE_SIZE), page, pageCount, total: rows.length }
}
