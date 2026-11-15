// devkit:test-change development-plan §5 3단계 — 골격 화면을 공통 셸로 대체, 셸의 체결 연결·테마 적용까지 기다리도록 바꿈(리뷰 P1 원인)
// devkit:test-change step-4 — 앱 전체를 처음 불러오는 시간이 시험 47개 병렬 실행에서 기본 5초를 넘겨(단독 1.3초) 제한 시간만 15초로 늘림, 단언은 그대로
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_LOCAL,
  accountListBody,
  SUBSCRIPTION_STATUS_BODY,
  wsHealthBody,
} from "@/test/fixtures/backend-responses"
import { FakeEventSource } from "@/test/fake-event-source"
import { stubLocalStorage } from "@/test/memory-storage"
import { stubFetchRoutes } from "@/test/stub-fetch"

afterEach(() => {
  document.body.innerHTML = ""
  vi.resetModules()
  vi.unstubAllGlobals()
  FakeEventSource.reset()
})

describe("main", () => {
  it("#root 에 앱을 그린다", async () => {
    stubLocalStorage()
    vi.stubGlobal("EventSource", FakeEventSource)
    stubFetchRoutes({
      "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL),
      "/api/kis/ws/health": wsHealthBody("CONNECTED"),
      "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY,
    })
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    ;(
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = false
    document.body.innerHTML = '<div id="root"></div>'

    await import("./main")

    await vi.waitFor(() => {
      expect(document.querySelector("#root h1")?.textContent).toBe("홈")
    })
    // 화면이 보이자마자 끝내면 afterEach 가 전역 대역을 풀어 뒤늦게 도는 효과(체결 스트림 연결·테마 적용)가 깨짐(P1 와 같은 원인)
    await vi.waitFor(() => {
      // StrictMode 가 효과를 한 번 더 돌려 앞선 연결은 닫히고 마지막 연결만 열려 있음
      expect(FakeEventSource.instances.length).toBeGreaterThan(0)
      expect(FakeEventSource.latest.closed).toBe(false)
      expect(document.documentElement.classList.contains("light")).toBe(true)
    })
  }, 15_000)
})
