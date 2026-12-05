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

  // jsdom 에 배치 계산이 없어 높이·스크롤 위치·그림자 잘림은 클래스·DOM 구조로만 확인(실제 배치는 브라우저 몫)
  it("동시 최대 10개가 쌓여도 영역은 화면 높이 안에 머물고 넘치면 세로로 스크롤된다(R2-C1)", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })

    // devkit:test-change review/step-6/rereview-3.md R3-C2 그림자 여백으로 영역 위치가 -bottom-2 로 옮겨 계산값만 바뀜, 위쪽 1rem 조건 유지(rereview-4.md 약화 아님 판정, 사람 승인 2026-11-16)
    expect(region.className).toContain("max-h-[calc(100dvh-0.5rem)]")
    expect(region.className).toContain("overflow-y-auto")
  })

  it("넘칠 때 스크롤 원점이 아래라 가장 새 알림이 보인다(열 방향 거꾸로 영역의 직속 자식은 감싸개 하나, 알림은 그 안에)(R3-C1)", async () => {
    const toasts = [1, 2, 3].map((id) => toast({ id, title: `체결 ${id}`, detail: null, note: null }))
    const container = await render(<ToastRegion toasts={toasts} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })
    const wrapper = region.children[0]

    expect(region.className).toContain("flex-col-reverse")
    expect(region.children).toHaveLength(1)
    expect(wrapper?.children).toHaveLength(3)
    expect(wrapper?.className).not.toContain("flex-col-reverse")
  })

  // 클래스 단언 수준: shadow-lg 의 좌우 12px·아래 22px·위 2px 번짐이 넘침 처리 상자 안에 들어갈 안쪽 여백 + 알림 위치 유지(우 0+1rem, 아래 -0.5rem+1.5rem = 1rem)
  it("스크롤 영역은 알림 그림자 번짐만큼 안쪽 여백을 두고 알림 위치는 오른쪽·아래 1rem 그대로다(R3-C2)", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })
    const card = within(region).getByText("매수 체결").closest("[class*='shadow-lg']")

    expect(card).not.toBeNull()
    expect(region.className).toMatch(/(^|\s)px-4(\s|$)/)
    expect(region.className).toMatch(/(^|\s)pb-6(\s|$)/)
    expect(region.className).toMatch(/(^|\s)pt-1(\s|$)/)
    expect(region.className).toMatch(/(^|\s)right-0(\s|$)/)
    expect(region.className).toMatch(/(^|\s)-bottom-2(\s|$)/)
    expect(region.className).toContain("w-[22rem]")
    expect(region.className).toContain("max-w-[100vw]")
  })

  // 클래스 단언 수준: 초점 이동 때 브라우저가 영역 가장자리에 맞춰 스크롤해도 닫기 단추 초점 링(3px)이 잘리지 않을 여유
  it("스크롤 영역은 초점 이동 스크롤 여유를 두고 닫기 단추 링은 알림 안쪽 여백보다 작다(R3-C2 같은 종류)", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })
    const button = within(region).getByRole("button", { name: "체결 알림 닫기" })

    expect(region.className).toMatch(/(^|\s)scroll-py-2(\s|$)/)
    expect(button.className).toContain("focus-visible:ring-3")
    expect(button.parentElement?.className).toMatch(/(^|\s)p-3(\s|$)/)
  })

  // 클래스 단언 수준: 포인터를 스크롤 영역에서 켜야 간격 위 휠·스크롤 막대 조작 가능
  it("알림이 있으면 스크롤 영역이 포인터를 받는다(R3-C3)", async () => {
    const container = await render(<ToastRegion toasts={[toast()]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })

    expect(region.className).toMatch(/(^|\s)pointer-events-auto(\s|$)/)
    expect(region.className).not.toMatch(/(^|\s)pointer-events-none(\s|$)/)
  })

  it("알림이 0개면 영역은 포인터를 받지 않아 뒤 화면 클릭을 막지 않는다(R3-C3)", async () => {
    const container = await render(<ToastRegion toasts={[]} onDismiss={() => undefined} />)

    const region = within(container).getByRole("region", { name: "체결 알림" })

    expect(region.className).toMatch(/(^|\s)pointer-events-none(\s|$)/)
    expect(region.className).not.toMatch(/(^|\s)pointer-events-auto(\s|$)/)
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
