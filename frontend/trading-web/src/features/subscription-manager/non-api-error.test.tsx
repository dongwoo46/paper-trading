import { within } from "@testing-library/dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, useEffect } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { ToastContent } from "@/features/execution-stream/execution-toast"
import { cleanup, render } from "@/test/render"

import { useCatalogActions } from "./use-catalog-actions"
import { useSubscriptionChange } from "./use-subscription-change"

// AE21: 서버·네트워크·디코드 실패(ApiError)만 토스트·«결과 확인 필요» 로 보이고, 그 밖의 오류(코드 결함)는 삼키지 않고 다시 던짐.
// http 계층은 취소 외 실패를 전부 ApiError 로 바꾸므로 ApiError 가 아닌 오류는 이 호출 경계 안쪽의 결함임
const DEFECT = new TypeError("내부 결함")

vi.mock("@/shared/api/subscription-sources", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/subscription-sources")>()),
  changeSubscription: vi.fn(async () => {
    throw DEFECT
  }),
  syncCatalog: vi.fn(async () => {
    throw DEFECT
  }),
}))
vi.mock("@/shared/api/daily-collect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/daily-collect")>()),
  collectDaily: vi.fn(async () => {
    throw DEFECT
  }),
}))

afterEach(cleanup)

type ChangeApi = ReturnType<typeof useSubscriptionChange>
type ActionsApi = ReturnType<typeof useCatalogActions>

const scope = { source: "upbit", mode: "" } as const

function ChangeProbe({ notify, expose }: { notify: (toast: ToastContent) => void; expose: (api: ChangeApi) => void }) {
  const api = useSubscriptionChange(scope, notify)
  useEffect(() => {
    expose(api)
  })
  return <p>{api.isPending("KRW-BTC") ? "요청 중" : "대기"}</p>
}

function ActionsProbe({ notify, expose }: { notify: (toast: ToastContent) => void; expose: (api: ActionsApi) => void }) {
  const api = useCatalogActions(notify)
  useEffect(() => {
    expose(api)
  })
  return <p>{api.running === null ? "대기" : "실행 중"}</p>
}

const withQuery = (element: React.ReactElement) => (
  <QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>
)

describe("ApiError 가 아닌 오류는 삼키지 않는다(AE21)", () => {
  it("구독 변경: 토스트로 바꾸지 않고 던지며, 요청 중 표시는 풀린다(다시 누를 수 있음)", async () => {
    const notify = vi.fn()
    let api!: ChangeApi
    const view = within(await render(withQuery(<ChangeProbe notify={notify} expose={(next) => {
            api = next
          }} />)))

    let rejection: unknown
    await act(async () => {
      await api.change("subscribe", "KRW-BTC", "비트코인").catch((error: unknown) => (rejection = error))
    })

    expect(rejection).toBe(DEFECT)
    expect(notify).not.toHaveBeenCalled()
    expect(view.getByText("대기")).toBeTruthy()
  })

  it("카탈로그 동기화: 토스트로 바꾸지 않고 던지며, 실행 중 표시는 풀린다", async () => {
    const notify = vi.fn()
    let api!: ActionsApi
    const view = within(await render(withQuery(<ActionsProbe notify={notify} expose={(next) => {
            api = next
          }} />)))

    let rejection: unknown
    await act(async () => {
      await api.sync("upbit").catch((error: unknown) => (rejection = error))
    })

    expect(rejection).toBe(DEFECT)
    expect(notify).not.toHaveBeenCalled()
    expect(view.getByText("대기")).toBeTruthy()
  })

  it("일괄 수집: «결과 확인 필요» 나 실패 토스트로 바꾸지 않고 던지며, 실행 중 표시는 풀리고 결과는 비어 있다", async () => {
    const notify = vi.fn()
    let api!: ActionsApi
    const view = within(await render(withQuery(<ActionsProbe notify={notify} expose={(next) => {
            api = next
          }} />)))

    let rejection: unknown
    await act(async () => {
      await api.collect("pykrx").catch((error: unknown) => (rejection = error))
    })

    expect(rejection).toBe(DEFECT)
    expect(notify).not.toHaveBeenCalled()
    expect(api.outcome).toBeNull()
    expect(view.getByText("대기")).toBeTruthy()
  })
})
