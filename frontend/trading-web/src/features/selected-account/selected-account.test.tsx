import { within } from "@testing-library/dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, type ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { queryKeys } from "@/shared/api/query-keys"
import {
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  ACCOUNT_UPBIT_LIVE,
  accountListBody,
} from "@/test/fixtures/backend-responses"
import { click, eventually } from "@/test/interact"
import { stubLocalStorage } from "@/test/memory-storage"
import { cleanup, render } from "@/test/render"
import { deferredResponse, jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { SelectedAccountProvider, useSelectedAccount } from "./selected-account-provider"
import { SELECTED_ACCOUNT_STORAGE_KEY } from "./selected-account-storage"
import { useAccountQuery } from "./use-account-query"

const ALL_ACCOUNTS = accountListBody(
  ACCOUNT_LOCAL,
  ACCOUNT_KIS_LIVE,
  ACCOUNT_KIS_PAPER,
  ACCOUNT_UPBIT_LIVE
)

function Probe() {
  const { status, accounts, selectedAccountId, selectAccount, retry } = useSelectedAccount()
  return (
    <div>
      <p>상태 {status}</p>
      <p>선택 {selectedAccountId ?? "없음"}</p>
      <p>목록 {accounts.map((account) => account.accountName).join(",")}</p>
      <button onClick={() => selectAccount(2)}>2번 계좌 선택</button>
      <button onClick={retry}>목록 다시 불러오기</button>
    </div>
  )
}

const wrap = (children: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => (
  <QueryClientProvider client={client}>
    <SelectedAccountProvider>{children}</SelectedAccountProvider>
  </QueryClientProvider>
)

beforeEach(() => {
  stubLocalStorage()
})

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

describe("SelectedAccountProvider — 계좌 선택(D8)", () => {
  it("불러오는 동안은 pending, 선택 계좌는 없다", async () => {
    const pending = deferredResponse()
    stubFetchRoutes({ "/api/v1/accounts": () => pending.promise as never })

    const view = within(await render(wrap(<Probe />)))

    expect(view.getByText("상태 pending")).toBeTruthy()
    expect(view.getByText("선택 없음")).toBeTruthy()
  })

  it("LIVE 계좌를 빼고 보여 주며 저장된 선택이 없으면 첫 계좌를 고른다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": ALL_ACCOUNTS })

    const view = within(await render(wrap(<Probe />)))

    await eventually(() => view.getByText("목록 로컬 주식,KIS 모의"))
    expect(view.getByText("선택 1")).toBeTruthy()
  })

  it("선택을 localStorage 에 저장하고 다시 열면 유지한다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": ALL_ACCOUNTS })
    const first = within(await render(wrap(<Probe />)))
    await eventually(() => first.getByText("상태 success"))
    await click(first.getByRole("button", { name: "2번 계좌 선택" }))
    expect(first.getByText("선택 2")).toBeTruthy()
    expect(localStorage.getItem(SELECTED_ACCOUNT_STORAGE_KEY)).toBe("2")
    await cleanup()

    const second = within(await render(wrap(<Probe />)))

    await eventually(() => second.getByText("선택 2"))
  })

  it("저장된 계좌가 목록에 없으면(삭제·LIVE) 첫 계좌로 돌아간다", async () => {
    localStorage.setItem(SELECTED_ACCOUNT_STORAGE_KEY, "3")
    stubFetchRoutes({ "/api/v1/accounts": ALL_ACCOUNTS })

    const view = within(await render(wrap(<Probe />)))

    await eventually(() => view.getByText("선택 1"))
  })

  it("저장소가 막혀 있어도(SecurityError) 선택은 동작한다", async () => {
    const denied = () => {
      throw new DOMException("denied", "SecurityError")
    }
    vi.stubGlobal("localStorage", { getItem: denied, setItem: denied })
    stubFetchRoutes({ "/api/v1/accounts": ALL_ACCOUNTS })

    const view = within(await render(wrap(<Probe />)))
    await eventually(() => view.getByText("상태 success"))
    await click(view.getByRole("button", { name: "2번 계좌 선택" }))

    expect(view.getByText("선택 2")).toBeTruthy()
  })

  it("목록 요청이 실패하면 error 이고 다시 불러오면 회복한다", async () => {
    let attempt = 0
    stubFetchRoutes({
      "/api/v1/accounts": () => {
        attempt += 1
        return attempt === 1
          ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
          : jsonResponse(ALL_ACCOUNTS)
      },
    })

    const view = within(await render(wrap(<Probe />)))
    await eventually(() => view.getByText("상태 error"))

    await click(view.getByRole("button", { name: "목록 다시 불러오기" }))

    await eventually(() => view.getByText("상태 success"))
    expect(view.getByText("선택 1")).toBeTruthy()
  })
})

function OrdersProbe({ fetchOrders }: { fetchOrders: (accountId: number) => Promise<string> }) {
  const { selectAccount } = useSelectedAccount()
  const query = useAccountQuery(queryKeys.orders, (accountId) => fetchOrders(accountId))
  return (
    <div>
      <p>주문 {query.data ?? "없음"}</p>
      <button onClick={() => selectAccount(2)}>2번 계좌 선택</button>
    </div>
  )
}

describe("useAccountQuery — 계좌 전환 경쟁(EDGE-03)", () => {
  it("첫 계좌 응답이 늦게 와도 새 계좌 화면을 덮지 않는다", async () => {
    stubFetchRoutes({ "/api/v1/accounts": ALL_ACCOUNTS })
    let resolveFirst!: (value: string) => void
    const fetchOrders = vi.fn((accountId: number) =>
      accountId === 1
        ? new Promise<string>((resolve) => {
            resolveFirst = resolve
          })
        : Promise.resolve("계좌2 주문")
    )
    const view = within(await render(wrap(<OrdersProbe fetchOrders={fetchOrders} />)))
    await eventually(() => expect(fetchOrders).toHaveBeenCalledWith(1))

    await click(view.getByRole("button", { name: "2번 계좌 선택" }))
    await eventually(() => view.getByText("주문 계좌2 주문"))

    await act(async () => resolveFirst("계좌1 주문"))

    expect(view.getByText("주문 계좌2 주문")).toBeTruthy()
    expect(view.queryByText("주문 계좌1 주문")).toBeNull()
  })

  it("계좌가 아직 정해지지 않았으면 요청하지 않는다", async () => {
    const pending = deferredResponse()
    stubFetchRoutes({ "/api/v1/accounts": () => pending.promise as never })
    const fetchOrders = vi.fn(async () => "x")

    await render(wrap(<OrdersProbe fetchOrders={fetchOrders} />))

    expect(fetchOrders).not.toHaveBeenCalled()
  })
})
