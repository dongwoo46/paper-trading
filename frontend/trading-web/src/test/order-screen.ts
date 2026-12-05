import { within } from "@testing-library/dom"
import type { vi } from "vitest"

import { click, eventually } from "./interact"
import {
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  catalogSearchBody,
  catalogSymbol,
  krSymbol,
  listBody,
  marketFeatureBody,
  orderItem,
  position,
} from "./fixtures/backend-responses"
import { jsonResponse, type RouteHandler } from "./stub-fetch"

// 주문 화면 시험이 같이 쓰는 가짜 백엔드·조작 도우미(시험 전용)

export const ORDERS_ROUTE = "/api/v1/accounts/1/orders"
export const PRICE_ROUTE = "/api/market/features/005930"
export const KR_SYMBOLS_ROUTE = "/api/symbols/kr"
export const CATALOG_SYMBOLS_ROUTE = "/api/yfinance/symbols/search"

/** 국내 종목 목록 기본 대역: [코드, 이름, 시장] */
export const DEFAULT_KR_SYMBOLS: [string, string, string][] = [
  ["005930", "삼성전자", "KOSPI"],
  ["000660", "SK하이닉스", "KOSPI"],
  ["035720", "카카오", "KOSDAQ"],
]

const queryOf = (url: string) => new URL(url, "http://host").searchParams.get("query") ?? ""

/** 서버처럼 검색어(코드·이름 부분 일치)로 거르는 국내 종목 목록 응답 */
export const krSymbolsHandler =
  (rows: [string, string, string][] = DEFAULT_KR_SYMBOLS): RouteHandler =>
  (url) => {
    const query = queryOf(url).toLowerCase()
    const matched = rows.filter(([symbol, name]) => `${symbol}${name}`.toLowerCase().includes(query))
    return jsonResponse(listBody(...matched.map(([symbol, name, market]) => krSymbol(symbol, name, market))))
  }

/** 해외 카탈로그 기본 대역 */
export const catalogSymbolsHandler: RouteHandler = (url) => {
  const query = queryOf(url).toLowerCase()
  const rows = [catalogSymbol("AAPL", "Apple Inc."), catalogSymbol("MSFT", "Microsoft Corporation")]
  return jsonResponse(catalogSearchBody(...rows.filter((row) => row.toLowerCase().includes(query))))
}
type OrdersHandlerOptions = {
  pending?: string[]
  partial?: string[]
  /** 주문 생성(POST) 응답, 기본은 201 + 주문 1건 */
  onPost?: RouteHandler
}

/** 같은 경로의 GET(상태별 미체결 목록)·POST(주문 생성)를 나눠 응답한다 */
export function ordersHandler({ pending = [], partial = [], onPost }: OrdersHandlerOptions = {}): RouteHandler {
  return (url, init) => {
    if (init?.method === "POST") {
      return onPost !== undefined ? onPost(url, init) : jsonResponse(orderItem({ orderId: "21" }), 201)
    }
    return jsonResponse(listBody(...(url.includes("status=PARTIAL") ? partial : pending)))
  }
}

/** 계좌 1(LOCAL) 주문 화면이 부르는 경로 전부 */
export const orderRoutes = (
  overrides: Record<string, RouteHandler | string> = {}
): Record<string, RouteHandler | string> => ({
  [ORDERS_ROUTE]: ordersHandler(),
  [PRICE_ROUTE]: marketFeatureBody(),
  [KR_SYMBOLS_ROUTE]: krSymbolsHandler(),
  [CATALOG_SYMBOLS_ROUTE]: catalogSymbolsHandler,
  // 주문 폼의 가용 예수금·매도 주문가능수량(계좌 상세·포지션)
  "/api/v1/accounts/1": ACCOUNT_LOCAL,
  "/api/v1/accounts/1/positions": listBody(position()),
  "/api/v1/accounts/2": ACCOUNT_KIS_PAPER,
  "/api/v1/accounts/2/positions": "[]",
  ...overrides,
})

type Scope = ReturnType<typeof within>

/** 종목 목록(국내 탭 기본)에서 코드가 든 행을 눌러 주문 대상으로 고른다 */
export async function lookUpSymbol(main: Scope, ticker = "005930") {
  await eventually(() => main.getByRole("button", { name: new RegExp(ticker) }))
  await click(main.getByRole("button", { name: new RegExp(ticker) }))
}

/** 주문 폼 영역(계좌 목록이 와야 그려짐) */
export async function findOrderForm(main: Scope) {
  await eventually(() => main.getByRole("region", { name: "주문 폼" }))
  return within(main.getByRole("region", { name: "주문 폼" }))
}

type FetchMock = ReturnType<typeof vi.fn>

export const postCalls = (fetchMock: FetchMock) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")

export const postedBodies = (fetchMock: FetchMock) =>
  postCalls(fetchMock).map(([, init]) => JSON.parse(String(init?.body)) as Record<string, unknown>)

export const deleteCalls = (fetchMock: FetchMock) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE")

/** 상태 필터가 붙은 미체결 목록 GET 횟수 */
export const openOrderGets = (fetchMock: FetchMock) =>
  fetchMock.mock.calls.filter(
    ([url, init]) => String(url).startsWith(`${ORDERS_ROUTE}?status=`) && (init?.method ?? "GET") === "GET"
  ).length
