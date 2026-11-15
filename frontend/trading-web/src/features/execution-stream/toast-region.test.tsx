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
})
