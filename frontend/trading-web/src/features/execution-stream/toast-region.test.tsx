import { within } from "@testing-library/dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import { click } from "@/test/interact"
import { cleanup, render } from "@/test/render"

import type { Toast } from "./execution-toast"
import { ToastRegion } from "./toast-region"

afterEach(async () => {
  await cleanup()
})

const toast = (overrides: Partial<Toast> = {}): Toast => ({
  id: 1,
  kind: "execution",
  tone: "buy",
  title: "매수 체결",
  detail: "삼성전자 10 @ 71,000원",
  note: "주문 번호 7",
  ...overrides,
})

describe("ToastRegion", () => {
  it("영역 이름은 «체결 알림», 닫기 단추 이름은 «체결 알림 닫기»", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })

    expect(within(region).getByRole("button", { name: "체결 알림 닫기" })).toBeTruthy()
    expect(within(region).getByText("매수 체결")).toBeTruthy()
  })

  it("neutral 톤 제목은 매수·매도·오류 색을 빌리지 않는다", async () => {
    const container = await render(
      <ToastRegion toasts={[toast({ tone: "neutral", title: "구독했습니다", detail: null, note: null })]} onDismiss={() => undefined} />
    )

    const title = within(container).getByText("구독했습니다")

    expect(title.className).toContain("text-foreground")
    expect(title.className).not.toMatch(/tone-buy|tone-sell|destructive/)
  })

  it("닫기 단추는 그 알림의 id 로 onDismiss 를 부른다", async () => {
    const onDismiss = vi.fn()
    const container = await render(<ToastRegion toasts={[toast({ id: 9 })]} onDismiss={onDismiss} />)

    await click(within(container).getByRole("button", { name: "체결 알림 닫기" }))

    expect(onDismiss).toHaveBeenCalledWith(9)
  })

  // jsdom 에 배치 계산이 없어 높이·스크롤 위치는 클래스·DOM 구조로만 확인(실제 배치는 브라우저 몫)
  it("동시 최대 10개가 쌓여도 영역은 화면 높이 안에 머물고 넘치면 세로로 스크롤된다(R2-C1)", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })

    expect(region.className).toContain("max-h-[calc(100dvh-2rem)]")
    expect(region.className).toContain("overflow-y-auto")
  })

  it("넘칠 때 스크롤 원점이 아래라 가장 새 알림이 보인다(열 방향 거꾸로, 자식은 하나)", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })

    expect(region.className).toContain("flex-col-reverse")
    expect(region.children).toHaveLength(1)
  })

  it("화면 순서는 오래된 알림이 위, 새 알림이 아래이고 알림을 숨기지 않는다(DOM 순서 = 쌓인 순서)", async () => {
    const toasts = Array.from({ length: 10 }, (_, index) =>
      toast({ id: index + 1, title: `체결 ${index + 1}`, detail: null, note: null })
    )
    const container = await render(<ToastRegion toasts={toasts} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })
    const titles = within(region)
      .getAllByText(/^체결 \d+$/)
      .map((node) => node.textContent)

    expect(titles).toEqual(toasts.map((item) => item.title))
    expect(within(region).getAllByRole("button", { name: "체결 알림 닫기" })).toHaveLength(10)
    expect(region.querySelector("[class*='flex-col-reverse']")).toBeNull()
  })
})
