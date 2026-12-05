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

  it("에러: 화면이 정한 오류 문구(errorMessage)가 있으면 공용 문구 대신 그 문구를 보이고 «다시 시도» 는 그대로다", async () => {
    const onRetry = vi.fn()
    const view = within(
      await render(
        <DataRegion
          {...baseProps}
          status="error"
          errorMessage="연동 상태를 불러오지 못했습니다"
          error={normalizeApiError(500, { status: 500, code: "X", message: "내부 오류" })}
          onRetry={onRetry}
        />
      )
    )

    expect(view.getByText("연동 상태를 불러오지 못했습니다")).toBeTruthy()
    expect(view.queryByText("서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.")).toBeNull()
    await click(view.getByRole("button", { name: "다시 시도" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(view.getByText("서버 원문 보기")).toBeTruthy()
  })

  it("에러: 받아 둔 값이 있는 갱신 실패 줄에도 화면이 정한 문구를 쓴다", async () => {
    const view = within(
      await render(
        <DataRegion {...baseProps} status="error" staleSince={Date.now()} errorMessage="연동 상태를 불러오지 못했습니다" error={networkApiError()} />
      )
    )

    expect(view.getByText("연동 상태를 불러오지 못했습니다")).toBeTruthy()
    expect(view.getByText("본문 내용")).toBeTruthy()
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

describe("DataRegion — 제목 옆 작업(actions)·제목 아래 보조 문구(note)", () => {
  const STATES = [
    ["로딩", { status: "pending" }],
    ["빈", { status: "success", isEmpty: true }],
    ["에러", { status: "error" }],
    ["정상", { status: "success" }],
  ] as const

  it.each(STATES)("%s 상태에서도 작업 버튼과 보조 문구가 남는다", async (_name, state) => {
    const view = within(
      await render(
        <DataRegion
          {...baseProps}
          {...state}
          actions={<button type="button">지금 대사</button>}
          note="고정 안내 문구"
        />
      )
    )

    expect(view.getByRole("button", { name: "지금 대사" })).toBeTruthy()
    expect(view.getByText("고정 안내 문구")).toBeTruthy()
  })

  it("작업·보조 문구를 주지 않으면 아무것도 더하지 않는다", async () => {
    const view = within(await render(<DataRegion {...baseProps} />))

    expect(view.queryByRole("button")).toBeNull()
  })
})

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

describe("DataRegion — 갱신 실패 때 받아 둔 표 유지(L13·L14, 사람 결정 2026-11-15)", () => {
  const STALE_SINCE = new Date(2026, 10, 15, 9, 8, 7).getTime()
  const serverError = normalizeApiError(500, { status: 500, code: "X", message: "내부 오류" })

  it("에러인데 받아 둔 데이터가 있으면 표는 그대로 두고 위에 오류 줄과 «마지막 갱신 시각 기준» 을 보인다", async () => {
    const onRetry = vi.fn()
    const view = within(
      await render(<DataRegion {...baseProps} status="error" error={serverError} staleSince={STALE_SINCE} onRetry={onRetry} />)
    )

    expect(view.getByText("본문 내용")).toBeTruthy()
    expect(view.getByRole("alert").textContent).toContain("서버에 문제가 생겼습니다")
    expect(view.getByText("마지막 갱신 2026-11-15 09:08:07 기준")).toBeTruthy()
    await click(view.getByRole("button", { name: "다시 시도" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it("오류 줄이 표보다 위에 놓인다", async () => {
    const container = await render(
      <DataRegion {...baseProps} status="error" error={serverError} staleSince={STALE_SINCE} />
    )

    const alert = container.querySelector("[role='alert']")
    const body = within(container).getByText("본문 내용")
    expect(alert?.compareDocumentPosition(body)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it("에러이고 받아 둔 데이터가 없으면(첫 요청 실패) 예전처럼 오류만 보인다", async () => {
    const view = within(await render(<DataRegion {...baseProps} status="error" error={serverError} />))

    expect(view.getByRole("alert")).toBeTruthy()
    expect(view.queryByText("본문 내용")).toBeNull()
    expect(view.queryByText(/마지막 갱신/)).toBeNull()
  })

  it("받아 둔 데이터가 빈 목록이면 빈 문구를 오류 줄 아래에 보인다", async () => {
    const view = within(
      await render(<DataRegion {...baseProps} status="error" isEmpty error={serverError} staleSince={STALE_SINCE} />)
    )

    expect(view.getByRole("alert")).toBeTruthy()
    expect(view.getByText("미체결 주문이 없습니다.")).toBeTruthy()
  })

  it("정상 상태에서는 staleSince 가 있어도 오류 줄·마지막 갱신 문구가 없다", async () => {
    const view = within(await render(<DataRegion {...baseProps} staleSince={STALE_SINCE} />))

    expect(view.queryByRole("alert")).toBeNull()
    expect(view.queryByText(/마지막 갱신/)).toBeNull()
  })
})
