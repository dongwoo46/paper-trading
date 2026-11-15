import { within } from "@testing-library/dom"
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { afterEach, describe, expect, it, vi } from "vitest"

import { networkApiError, normalizeApiError } from "@/shared/api/error"
import { click, eventually } from "@/test/interact"
import { cleanup, render } from "@/test/render"
import { jsonResponse, stubFetchRoutes } from "@/test/stub-fetch"

import { DataRegion, type DataRegionProps } from "./data-region"

afterEach(cleanup)

const baseProps: DataRegionProps = {
  title: "미체결 주문",
  status: "success",
  emptyMessage: "미체결 주문이 없습니다.",
  onRetry: () => undefined,
  children: <p>본문 내용</p>,
}

describe("DataRegion — 4상태 틀(§6 2행)", () => {
  it("로딩: 제목은 남고 본문 자리에 불러오는 중 표시가 뜬다", async () => {
    const view = within(await render(<DataRegion {...baseProps} status="pending" />))

    expect(view.getByRole("heading", { name: "미체결 주문" })).toBeTruthy()
    expect(view.getByRole("status").textContent).toContain("불러오는 중")
    expect(view.queryByText("본문 내용")).toBeNull()
  })

  it("빈: 제목은 남고 화면이 정한 빈 문구가 뜬다", async () => {
    const view = within(await render(<DataRegion {...baseProps} isEmpty />))

    expect(view.getByRole("heading", { name: "미체결 주문" })).toBeTruthy()
    expect(view.getByText("미체결 주문이 없습니다.")).toBeTruthy()
    expect(view.queryByText("본문 내용")).toBeNull()
  })

  it("에러: 사용자 문구를 보이고 «다시 시도» 가 재요청을 부른다", async () => {
    const onRetry = vi.fn()
    const view = within(
      await render(
        <DataRegion
          {...baseProps}
          status="error"
          error={normalizeApiError(500, { status: 500, code: "X", message: "내부 오류" })}
          onRetry={onRetry}
        />
      )
    )

    expect(view.getByRole("heading", { name: "미체결 주문" })).toBeTruthy()
    expect(view.getByRole("alert").textContent).toContain(
      "서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요."
    )
    await click(view.getByRole("button", { name: "다시 시도" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it("에러: 서버 원문은 접어 둔다(EDGE-05)", async () => {
    const view = within(
      await render(
        <DataRegion
          {...baseProps}
          status="error"
          error={normalizeApiError(500, { status: 500, code: "X", message: "내부 오류" })}
        />
      )
    )

    const details = view.getByRole("group") as HTMLDetailsElement
    expect(details.open).toBe(false)
    expect(details.textContent).toContain("내부 오류")
  })

  it("에러: 원문 속 계좌번호·토큰은 가려서 보인다(P5 golden)", async () => {
    const container = await render(
      <DataRegion
        {...baseProps}
        status="error"
        error={normalizeApiError(500, {
          status: 500,
          code: "KIS_ERROR",
          message: "계좌 12345678-01 실패 Bearer abc123DEF456ghi789",
        })}
      />
    )

    expect(container.textContent).toContain("계좌 12****78-01 실패 Bearer ********")
    expect(container.textContent).not.toContain("12345678-01")
    expect(container.textContent).not.toContain("abc123DEF456ghi789")
  })

  it("에러: 원문이 없으면 접는 영역을 만들지 않는다", async () => {
    const view = within(
      await render(<DataRegion {...baseProps} status="error" error={networkApiError()} />)
    )

    expect(view.queryByRole("group")).toBeNull()
  })

  it("에러: ApiError 가 아닌 예외는 일반 문구만 보이고 메시지를 싣지 않는다", async () => {
    const container = await render(
      <DataRegion
        {...baseProps}
        status="error"
        error={new Error("내부 스택 12345678-01")}
      />
    )

    expect(container.textContent).toContain("문제가 생겨 불러오지 못했습니다.")
    expect(container.textContent).not.toContain("12345678-01")
  })

  it("정상: 본문을 보인다", async () => {
    const view = within(await render(<DataRegion {...baseProps} />))

    expect(view.getByRole("heading", { name: "미체결 주문" })).toBeTruthy()
    expect(view.getByText("본문 내용")).toBeTruthy()
  })
})

function QueryRegion() {
  const query = useQuery({
    queryKey: ["probe"],
    queryFn: async () => {
      const response = await fetch("/probe")
      if (!response.ok) throw networkApiError()
      return response.text()
    },
  })
  return (
    <DataRegion
      title="프로브"
      status={query.status}
      error={query.error}
      emptyMessage="없음"
      onRetry={() => void query.refetch()}
    >
      <p>받은 값 {query.data}</p>
    </DataRegion>
  )
}

describe("DataRegion — 쿼리와 묶인 «다시 시도» (T9)", () => {
  it("누르면 실제로 다시 요청하고 성공하면 본문으로 바뀐다", async () => {
    let attempt = 0
    const fetchMock = stubFetchRoutes({
      "/probe": () => {
        attempt += 1
        return attempt === 1 ? jsonResponse("x", 500) : jsonResponse("ok")
      },
    })
    const view = within(
      await render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <QueryRegion />
        </QueryClientProvider>
      )
    )
    await eventually(() => view.getByRole("alert"))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await click(view.getByRole("button", { name: "다시 시도" }))

    await eventually(() => view.getByText("받은 값 ok"))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
