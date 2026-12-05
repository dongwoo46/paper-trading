import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act } from "react"
import { afterEach, describe, expect, it } from "vitest"

import { queryKeys } from "@/shared/api/query-keys"
import { cleanup, render } from "@/test/render"

import { useLatestDataTime } from "./use-latest-data-time"

function Probe() {
  return <p>기준 {useLatestDataTime() ?? "없음"}</p>
}

async function mount() {
  const queryClient = new QueryClient()
  const container = await render(
    <QueryClientProvider client={queryClient}>
      <Probe />
    </QueryClientProvider>
  )
  return { container, queryClient }
}

const setData = (client: QueryClient, key: readonly unknown[], updatedAt: number) =>
  act(async () => {
    client.setQueryData(key, ["x"], { updatedAt })
  })

afterEach(cleanup)

describe("useLatestDataTime — 화면 데이터 쿼리만 센다(T3)", () => {
  it("쿼리가 없으면 없음이다", async () => {
    const { container } = await mount()

    expect(container.textContent).toBe("기준 없음")
  })

  it("상태 점 폴링·계좌 목록 쿼리는 세지 않는다", async () => {
    const { container, queryClient } = await mount()

    await setData(queryClient, queryKeys.kisWsHealth, 3000)
    await setData(queryClient, queryKeys.subscriptionStatus, 4000)
    await setData(queryClient, queryKeys.accounts, 5000)

    expect(container.textContent).toBe("기준 없음")
  })

  it("화면 데이터 쿼리(주문·포지션 등) 중 가장 최근 시각을 돌려준다", async () => {
    const { container, queryClient } = await mount()

    await setData(queryClient, queryKeys.orders(1), 1000)
    await setData(queryClient, queryKeys.positions(1), 2000)
    await setData(queryClient, queryKeys.kisWsHealth, 9000)

    expect(container.textContent).toBe("기준 2000")
  })
})
