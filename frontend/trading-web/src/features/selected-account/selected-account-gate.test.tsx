import { within } from "@testing-library/dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_LIVE,
  ACCOUNT_LOCAL,
  accountListBody,
} from "@/test/fixtures/backend-responses"
import { click, eventually } from "@/test/interact"
import { stubLocalStorage } from "@/test/memory-storage"
import { cleanup, render } from "@/test/render"
import { deferredResponse, jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { SelectedAccountGate } from "./selected-account-gate"
import { SelectedAccountProvider } from "./selected-account-provider"

async function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return within(
    await render(
      <QueryClientProvider client={client}>
        <SelectedAccountProvider>
          <SelectedAccountGate>
            {(account) => <p>선택 계좌 {account.accountName}</p>}
          </SelectedAccountGate>
        </SelectedAccountProvider>
      </QueryClientProvider>
    )
  )
}

beforeEach(() => {
  stubLocalStorage()
})

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

describe("SelectedAccountGate — 선택 계좌가 정해진 뒤에만 화면 본문을 그린다", () => {
  it("계좌 목록을 불러오는 동안은 로딩 표시만 보인다", async () => {
    const pending = deferredResponse()
    stubFetchRoutes({ "/api/v1/accounts": () => pending.promise as never })

    const view = await mount()

    expect(view.getByRole("status")).toBeTruthy()
    expect(view.queryByText(/선택 계좌/)).toBeNull()
  })

  it("선택 계좌가 있으면 그 계좌로 본문을 그린다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": accountListBody(ACCOUNT_LOCAL) })

    const view = await mount()

    await eventually(() => view.getByText("선택 계좌 로컬 주식"))
  })

  it("계좌가 하나도 없으면 스켈레톤이 끝나고 «계좌 없음» 빈 상태를 보인다(step-3 넘길 사항)", async () => {
    stubFetchRoutes({ "/api/v1/accounts": "[]" })

    const view = await mount()

    await eventually(() => view.getByText("계좌 없음"))
    expect(view.queryByRole("status")).toBeNull()
  })

  it("LIVE 계좌만 있어 선택 가능한 계좌가 없어도 «계좌 없음» 이다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": accountListBody(ACCOUNT_KIS_LIVE) })

    const view = await mount()

    await eventually(() => view.getByText("계좌 없음"))
  })

  it("목록 요청이 실패하면 오류와 «다시 시도» 를 보이고 누르면 다시 요청한다", async () => {
    let calls = 0
    stubFetchRoutes({
      "/api/v1/accounts": () => {
        calls += 1
        return calls === 1
          ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
          : jsonResponse(accountListBody(ACCOUNT_LOCAL))
      },
    })
    const view = await mount()
    await eventually(() => view.getByRole("alert"))

    await click(view.getByRole("button", { name: "다시 시도" }))

    await eventually(() => view.getByText("선택 계좌 로컬 주식"))
    expect(calls).toBe(2)
  })
})
