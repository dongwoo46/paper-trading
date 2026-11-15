// devkit:test-change development-plan §5 3단계 — step-1 골격 화면(skeleton-page)을 공통 셸로 대체, 시험 기준을 셸 홈 화면으로 옮김
import { within } from "@testing-library/dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ThemeProvider } from "@/app/providers/theme-provider"
import {
  ACCOUNT_LOCAL,
  accountListBody,
  SUBSCRIPTION_STATUS_BODY,
  wsHealthBody,
} from "@/test/fixtures/backend-responses"
import { FakeEventSource } from "@/test/fake-event-source"
import { eventually } from "@/test/interact"
import { stubLocalStorage } from "@/test/memory-storage"
import { cleanup, render } from "@/test/render"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { App } from "./App"

beforeEach(() => {
  stubLocalStorage()
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  vi.stubGlobal("EventSource", FakeEventSource)
  FakeEventSource.reset()
  stubFetchRoutes({
    "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL),
    "/api/kis/ws/health": wsHealthBody("CONNECTED"),
    "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
  })
})

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

describe("App", () => {
  it("브라우저 주소(/) 의 홈 화면을 공통 셸 안에 그린다", async () => {
    const view = within(
      await render(
        <ThemeProvider>
          <App />
        </ThemeProvider>
      )
    )

    expect(within(view.getByRole("main")).getByRole("heading", { level: 1, name: "홈" })).toBeTruthy()
    expect(view.getByRole("navigation", { name: "주 메뉴" })).toBeTruthy()
    await eventually(() => view.getByRole("combobox", { name: "계좌" }))
  })

  it("체결 스트림 주소로 EventSource 를 한 번 연다", async () => {
    await render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    )

    expect(FakeEventSource.instances.map((source) => source.url)).toEqual([
      "/api/v1/executions/stream",
    ])
  })
})
