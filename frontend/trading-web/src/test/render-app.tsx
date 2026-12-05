import { within } from "@testing-library/dom"
import { QueryClient } from "@tanstack/react-query"
import { MemoryRouter } from "react-router"
import { vi } from "vitest"

import { AppProviders } from "@/app/providers/app-providers"
import { ThemeProvider } from "@/app/providers/theme-provider"
import { AppRoutes } from "@/app/routes"

import {
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  accountListBody,
  SUBSCRIPTION_STATUS_BODY,
  wsHealthBody,
} from "./fixtures/backend-responses"
import { FakeEventSource } from "./fake-event-source"
import { stubLocalStorage } from "./memory-storage"
import { render } from "./render"
import { stubFetchRoutes, type RouteHandler } from "./stub-fetch"

type RenderAppOptions = {
  path?: string
  /** localStorage 초기 값(저장된 선택·테마) */
  storage?: Record<string, string>
  /** 저장소 차단 대역: 접근 때 SecurityError, 또는 localStorage 자체가 null */
  storageFailure?: "security-error" | "null"
  /** 경로별 응답을 기본값 위에 덮어씀 */
  responses?: Record<string, RouteHandler | string>
}

/** 시스템 테마(라이트) matchMedia 대역: ThemeProvider 가 필요 */
function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function stubBlockedStorage(failure: "security-error" | "null") {
  if (failure === "null") {
    vi.stubGlobal("localStorage", null)
    return
  }
  const denied = () => {
    throw new DOMException("denied", "SecurityError")
  }
  vi.stubGlobal("localStorage", { getItem: denied, setItem: denied, removeItem: denied })
}

/** 셸 전체(테마·쿼리·계좌·체결 SSE·라우터)를 가짜 백엔드와 EventSource 대역 위에 그린다 */
export async function renderApp({
  path = "/",
  storage = {},
  storageFailure,
  responses = {},
}: RenderAppOptions = {}) {
  const store = stubLocalStorage()
  for (const [key, value] of Object.entries(storage)) store.setItem(key, value)
  if (storageFailure !== undefined) stubBlockedStorage(storageFailure)
  stubMatchMedia()
  FakeEventSource.reset()
  document.documentElement.className = ""
  const fetchMock = stubFetchRoutes({
    "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_LIVE, ACCOUNT_KIS_PAPER),
    "/api/kis/ws/health": wsHealthBody("CONNECTED"),
    "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
    ...responses,
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const container = await render(
    <ThemeProvider>
      <AppProviders
        queryClient={queryClient}
        createSource={(url) => new FakeEventSource(url)}
      >
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    </ThemeProvider>
  )
  return {
    view: within(container),
    /** 서랍처럼 body 로 옮겨 그려지는 요소까지 */
    body: within(document.body),
    fetchMock,
    queryClient,
  }
}
