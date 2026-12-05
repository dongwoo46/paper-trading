import { describe, expect, it, vi } from "vitest"

import { combineQueries, type CombinableQuery } from "./combine-queries"

const query = (overrides: Partial<CombinableQuery> = {}): CombinableQuery => ({
  status: "success",
  error: null,
  data: [],
  dataUpdatedAt: 1000,
  refetch: vi.fn(),
  ...overrides,
})

describe("combineQueries — 쿼리 여럿을 영역 하나의 4상태로 합친다", () => {
  it("모두 성공이면 success", () => {
    expect(combineQueries([query(), query()]).status).toBe("success")
  })

  it("하나라도 받는 중이면 pending", () => {
    const combined = combineQueries([query(), query({ status: "pending", data: undefined })])

    expect(combined.status).toBe("pending")
  })

  it("하나라도 실패면 error(받는 중이어도 실패가 먼저), 오류는 실패한 쿼리의 것", () => {
    const failure = new Error("실패")
    const combined = combineQueries([
      query({ status: "pending", data: undefined }),
      query({ status: "error", error: failure, data: undefined }),
    ])

    expect(combined.status).toBe("error")
    expect(combined.error).toBe(failure)
  })

  it("실패했지만 모든 쿼리에 받아 둔 데이터가 있으면 staleSince 는 실패한 쿼리의 마지막 갱신 시각", () => {
    const combined = combineQueries([
      query({ dataUpdatedAt: 5000 }),
      query({ status: "error", error: new Error("x"), dataUpdatedAt: 3000 }),
    ])

    expect(combined.staleSince).toBe(3000)
  })

  it("실패한 쿼리가 둘 이상이면 staleSince 는 그중 가장 오래된 갱신 시각(실제보다 덜 낡아 보이면 안 된다)", () => {
    const combined = combineQueries([
      query({ status: "error", error: new Error("a"), dataUpdatedAt: 5000 }),
      query({ dataUpdatedAt: 9000 }),
      query({ status: "error", error: new Error("b"), dataUpdatedAt: 1000 }),
      query({ status: "error", error: new Error("c"), dataUpdatedAt: 3000 }),
    ])

    expect(combined.staleSince).toBe(1000)
  })

  it("받아 둔 데이터가 하나라도 없으면 staleSince 를 주지 않는다(첫 요청 실패)", () => {
    const combined = combineQueries([
      query({ data: undefined, status: "pending" }),
      query({ status: "error", error: new Error("x") }),
    ])

    expect(combined.staleSince).toBeUndefined()
  })

  it("성공이면 staleSince 도 없다", () => {
    expect(combineQueries([query()]).staleSince).toBeUndefined()
  })

  it("다시 시도는 실패한 쿼리만 다시 요청한다", () => {
    const ok = query()
    const failed = query({ status: "error", error: new Error("x") })

    combineQueries([ok, failed]).retry()

    expect(failed.refetch).toHaveBeenCalledTimes(1)
    expect(ok.refetch).not.toHaveBeenCalled()
  })
})
