import { within } from "@testing-library/dom"
import axe from "axe-core"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_KIS_PAPER,
  ACCOUNT_LOCAL,
  accountListBody,
  EXECUTION_EVENT_DATA,
  wsHealthBody,
} from "@/test/fixtures/backend-responses"
import { FakeEventSource } from "@/test/fake-event-source"
import { chooseOption, click, eventually, pressKey } from "@/test/interact"
import { renderApp } from "@/test/render-app"
import { cleanup } from "@/test/render"
import { jsonResponse } from "@/test/stub-fetch"

afterEach(async () => {
  await cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const SCREEN_TITLES = [
  ["/", "홈"],
  ["/accounts", "계좌·포지션"],
  ["/orders", "주문"],
  ["/history", "거래 내역"],
  ["/performance", "포트폴리오·성과"],
  ["/broker", "브로커 연동"],
  ["/collector", "수집 현황·구독 관리"],
] as const

describe("화면 경로 7개와 내비(v3 §1·§2, 완료 기준 1)", () => {
  it.each(SCREEN_TITLES)("%s 는 화면 제목 «%s» 만 렌더한다", async (path, title) => {
    const { view } = await renderApp({ path })

    const main = within(view.getByRole("main"))
    expect(main.getByRole("heading", { level: 1, name: title })).toBeTruthy()
    expect(main.queryByText(/준비 중/)).toBeNull()
  })

  it("알 수 없는 경로는 길 잃음 안내와 홈 링크를 보인다", async () => {
    const { view } = await renderApp({ path: "/nowhere" })

    const main = within(view.getByRole("main"))
    expect(main.getByRole("heading", { level: 1, name: "페이지를 찾을 수 없습니다" })).toBeTruthy()
    expect(main.getByRole("link", { name: "홈으로" })).toBeTruthy()
  })

  it("서비스명 «Paper Trading» 과 부제 «투자 실험실» 을 내비 위에 둔다", async () => {
    const { view } = await renderApp()

    const nav = within(view.getByRole("navigation", { name: "주 메뉴" }))
    expect(nav.getByText("Paper Trading")).toBeTruthy()
    expect(nav.getByText("투자 실험실")).toBeTruthy()
  })

  it("내비 그룹은 홈 / 투자 / 성과 / 연동·데이터 순이고 항목 순서가 v3 §1 과 같다", async () => {
    const { view } = await renderApp()

    const nav = within(view.getByRole("navigation", { name: "주 메뉴" }))
    const groups = nav.getAllByRole("group")
    expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual([
      "홈",
      "투자",
      "성과",
      "연동·데이터",
    ])
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "홈",
      "계좌·포지션",
      "주문",
      "거래 내역",
      "포트폴리오·성과",
      "브로커 연동",
      "수집 현황·구독 관리",
    ])
  })

  it("현재 화면 항목을 현재 위치로 표시한다", async () => {
    const { view } = await renderApp({ path: "/orders" })

    const nav = within(view.getByRole("navigation", { name: "주 메뉴" }))
    expect(nav.getByRole("link", { name: "주문" }).getAttribute("aria-current")).toBe("page")
    expect(nav.getByRole("link", { name: "홈" }).getAttribute("aria-current")).toBeNull()
  })

  it("알림 패널·엔진 요약 칩·승인 대기 배지는 만들지 않는다(v3 §2-5·§2-6)", async () => {
    const { view } = await renderApp()

    expect(view.queryByRole("button", { name: /알림/ })).toBeNull()
    expect(view.queryByText(/엔진/)).toBeNull()
    expect(view.queryByText(/승인 대기/)).toBeNull()
  })

  it("현재 화면의 그룹 경로를 상단 바에 보인다", async () => {
    const { view } = await renderApp({ path: "/orders" })

    expect(within(view.getByRole("banner")).getByText("투자 · 주문")).toBeTruthy()
  })
})

describe("상단 바 계좌 선택(D8·AS-06)", () => {
  it("LIVE 계좌를 뺀 계좌명 + 모드 항목을 보이고 선택 모드를 배지로 보인다", async () => {
    const { view } = await renderApp()
    const header = within(view.getByRole("banner"))

    await eventually(() => header.getByRole("option", { name: "로컬 주식 · LOCAL" }))
    const select = header.getByRole("combobox", { name: "계좌" })
    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "로컬 주식 · LOCAL",
      "KIS 모의 · KIS 모의",
    ])
    expect(header.getByText("LOCAL", { selector: "[data-slot='badge']" })).toBeTruthy()
  })

  it("선택을 바꾸면 배지가 바뀌고 새로고침 뒤에도 유지된다", async () => {
    const { view } = await renderApp()
    const header = within(view.getByRole("banner"))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))

    await chooseOption(header.getByRole("combobox", { name: "계좌" }), "2")

    expect(header.getByText("KIS 모의", { selector: "[data-slot='badge']" })).toBeTruthy()
    expect(localStorage.getItem("selectedAccountId")).toBe("2")
  })

  it("계좌 목록이 실패하면 안내와 «다시 시도» 를 보인다", async () => {
    const { view } = await renderApp({
      responses: {
        "/api/v1/accounts": () => jsonResponse('{"status":500,"code":"X","message":"실패"}', 500),
      },
    })
    const header = within(view.getByRole("banner"))

    await eventually(() => header.getByText("계좌 목록을 불러오지 못했습니다"))

    expect(header.getByRole("button", { name: "다시 시도" })).toBeTruthy()
  })

  it("«다시 시도» 를 누르면 계좌 목록을 다시 요청하고 성공하면 선택 상자가 돌아온다(T9)", async () => {
    let attempt = 0
    const { view, fetchMock } = await renderApp({
      responses: {
        "/api/v1/accounts": () => {
          attempt += 1
          return attempt === 1
            ? jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
            : jsonResponse(accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_PAPER))
        },
      },
    })
    const header = within(view.getByRole("banner"))
    await eventually(() => header.getByText("계좌 목록을 불러오지 못했습니다"))
    const accountCalls = () =>
      fetchMock.mock.calls.filter(([url]) => String(url) === "/api/v1/accounts").length
    expect(accountCalls()).toBe(1)

    await click(header.getByRole("button", { name: "다시 시도" }))

    await eventually(() => expect(accountCalls()).toBe(2))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))
    expect(header.queryByText("계좌 목록을 불러오지 못했습니다")).toBeNull()
  })

  it("데이터가 있는 채로 갱신만 실패하면 선택 상자를 유지하고 오류는 보조로 보인다(T4)", async () => {
    let attempt = 0
    const { view } = await renderApp({
      responses: {
        "/api/v1/accounts": () => {
          attempt += 1
          return attempt === 1
            ? jsonResponse(accountListBody(ACCOUNT_LOCAL, ACCOUNT_KIS_PAPER))
            : jsonResponse('{"status":500,"code":"X","message":"실패"}', 500)
        },
      },
    })
    const header = within(view.getByRole("banner"))
    await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))

    await click(view.getByRole("button", { name: "데이터 새로고침" }))

    await eventually(() => header.getByText("계좌 목록을 갱신하지 못했습니다"))
    const select = header.getByRole("combobox", { name: "계좌" }) as HTMLSelectElement
    expect(select.value).toBe("1")
    expect(header.getByRole("button", { name: "다시 시도" })).toBeTruthy()
    await chooseOption(select, "2")
    expect(header.getByText("KIS 모의", { selector: "[data-slot='badge']" })).toBeTruthy()
  })

  it("선택할 계좌가 없으면 «계좌 없음» 을 보인다", async () => {
    const { view } = await renderApp({ responses: { "/api/v1/accounts": "[]" } })
    const header = within(view.getByRole("banner"))

    await eventually(() => header.getByText("계좌 없음"))
  })
})

describe("내비 상태 점(v3 §2-2)", () => {
  it("브로커 연동·수집 현황 옆에 상태 점을 보인다", async () => {
    const { view } = await renderApp()

    await eventually(() => view.getByRole("img", { name: "브로커 연동 상태: 정상" }))
    expect(view.getByRole("img", { name: "수집 현황 상태: 정상" })).toBeTruthy()
  })

  it("KIS WebSocket 이 끊기면 브로커 점이 오류다", async () => {
    const { view } = await renderApp({
      responses: { "/api/kis/ws/health": wsHealthBody("DISCONNECTED") },
    })

    await eventually(() => view.getByRole("img", { name: "브로커 연동 상태: 오류" }))
  })
})

describe("데이터 기준 점·체결 SSE 끊김(v3 §2-4, EDGE-02)", () => {
  it("화면 데이터를 받기 전에는 «데이터 -», 받은 뒤에는 그 시각을 «HH:MM:SS 기준» 으로 보인다(T3)", async () => {
    const { view, queryClient } = await renderApp()
    await eventually(() => view.getByRole("combobox", { name: "계좌" }))
    await eventually(() => view.getByRole("img", { name: "브로커 연동 상태: 정상" }))
    // 계좌 목록·상태 점 응답은 이미 왔지만 화면 데이터가 아니라 시각을 올리지 않음
    expect(view.getByText("데이터 -")).toBeTruthy()

    await act(async () => {
      queryClient.setQueryData(["orders", 1], [], {
        updatedAt: new Date(2026, 10, 15, 15, 30, 4).getTime(),
      })
    })

    expect(view.getByText("데이터 15:30:04 기준")).toBeTruthy()
  })

  it("연결 중 → 실시간 → 재연결 중 으로 점 문구가 바뀐다", async () => {
    const { view } = await renderApp()
    expect(view.getByText("연결 중")).toBeTruthy()

    await act(async () => FakeEventSource.latest.open())
    expect(view.getByText("실시간")).toBeTruthy()

    await act(async () => FakeEventSource.latest.failRetrying())
    expect(view.getByText("재연결 중")).toBeTruthy()
  })

  it("오류 뒤 5초 동안 다시 열리지 않으면 «끊김» 이다", async () => {
    const { view } = await renderApp()
    await act(async () => FakeEventSource.latest.open())

    vi.useFakeTimers()
    await act(async () => FakeEventSource.latest.failRetrying())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })

    expect(view.getByText("끊김")).toBeTruthy()
    // 재시도는 계속되므로 끊김 옆에 재연결 시도 중임을 같이 보임(T7·EDGE-02)
    expect(view.getByText("재연결 시도 중")).toBeTruthy()
  })

  it("«끊김» 뒤 연결이 다시 열리면 보조 글자가 사라지고 «실시간» 이 된다", async () => {
    const { view } = await renderApp()
    await act(async () => FakeEventSource.latest.open())
    vi.useFakeTimers()
    await act(async () => FakeEventSource.latest.failRetrying())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(view.getByText("끊김")).toBeTruthy()

    await act(async () => FakeEventSource.latest.open())

    expect(view.getByText("실시간")).toBeTruthy()
    expect(view.queryByText("재연결 시도 중")).toBeNull()
  })

  it("새로고침 버튼이 데이터를 다시 요청한다", async () => {
    const { view, fetchMock } = await renderApp()
    await eventually(() => view.getByRole("img", { name: "브로커 연동 상태: 정상" }))
    const accountCalls = () =>
      fetchMock.mock.calls.filter(([url]) => String(url) === "/api/v1/accounts").length
    expect(accountCalls()).toBe(1)

    await click(view.getByRole("button", { name: "데이터 새로고침" }))

    await eventually(() => expect(accountCalls()).toBe(2))
  })

  it("체결 이벤트를 받으면 토스트가 뜬다", async () => {
    const { view } = await renderApp()

    await act(async () => FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA))

    expect(view.getByText("매수 체결")).toBeTruthy()
  })
})

describe("테마(v2 §1-12)", () => {
  it("선택한 테마를 문서에 적용하고 저장한다", async () => {
    const { view } = await renderApp()

    await chooseOption(view.getByRole("combobox", { name: "테마" }), "dark")

    expect(document.documentElement.classList.contains("dark")).toBe(true)
    expect(localStorage.getItem("theme")).toBe("dark")
  })

  it("저장된 테마가 있으면 다시 열 때 적용하고 선택 상태로 보인다", async () => {
    const { view } = await renderApp({ storage: { theme: "dark" } })

    expect(document.documentElement.classList.contains("dark")).toBe(true)
    const select = view.getByRole("combobox", { name: "테마" }) as HTMLSelectElement
    expect(select.value).toBe("dark")
  })
})

async function findDialog(body: ReturnType<typeof within>): Promise<HTMLElement> {
  await eventually(() => body.getByRole("dialog"))
  return body.getByRole("dialog")
}

describe.each(["security-error", "null"] as const)(
  "저장소 차단(%s)에서도 앱 트리가 그려진다(T8)",
  (storageFailure) => {
    it("셸·홈 화면이 그려지고 계좌를 고를 수 있다", async () => {
      const { view } = await renderApp({ storageFailure })
      const header = within(view.getByRole("banner"))

      expect(within(view.getByRole("main")).getByRole("heading", { level: 1, name: "홈" })).toBeTruthy()
      await eventually(() => header.getByRole("option", { name: "KIS 모의 · KIS 모의" }))
      await chooseOption(header.getByRole("combobox", { name: "계좌" }), "2")
      expect(header.getByText("KIS 모의", { selector: "[data-slot='badge']" })).toBeTruthy()
    })

    it("테마는 바꾸면 이번 방문에는 적용된다(저장만 안 됨)", async () => {
      const { view } = await renderApp({ storageFailure })

      await chooseOption(view.getByRole("combobox", { name: "테마" }), "dark")

      expect(document.documentElement.classList.contains("dark")).toBe(true)
    })
  }
)

describe("768px 미만 서랍(v2 §1-14)", () => {
  it("메뉴 버튼으로 서랍을 열면 내비가 서랍 안에 뜨고 포커스가 들어간다", async () => {
    const { view, body } = await renderApp()

    await click(view.getByRole("button", { name: "메뉴 열기" }))

    const dialog = await findDialog(body)
    expect(within(dialog).getByText("Paper Trading")).toBeTruthy()
    expect(within(dialog).getByRole("link", { name: "주문" })).toBeTruthy()
    await eventually(() => expect(dialog.contains(document.activeElement)).toBe(true))
  })

  it("ESC 로 닫고 포커스가 메뉴 버튼으로 돌아온다", async () => {
    const { view, body } = await renderApp()
    const menuButton = view.getByRole("button", { name: "메뉴 열기" })
    // 실제 클릭은 버튼에 포커스를 줌(fireEvent.click 은 주지 않음)
    await act(async () => menuButton.focus())
    await click(menuButton)
    await findDialog(body)

    await pressKey(document.activeElement ?? document.body, "Escape")

    await eventually(() => expect(body.queryByRole("dialog")).toBeNull())
    await eventually(() => expect(document.activeElement).toBe(menuButton))
  })

  it("서랍에서 화면 링크를 누르면 이동하고 서랍이 닫힌다", async () => {
    const { view, body } = await renderApp()
    await click(view.getByRole("button", { name: "메뉴 열기" }))
    const dialog = await findDialog(body)

    await click(within(dialog).getByRole("link", { name: "주문" }))

    await eventually(() => expect(body.queryByRole("dialog")).toBeNull())
    expect(view.getByRole("heading", { level: 1, name: "주문" })).toBeTruthy()
  })
})

describe("좌측 내비 접기(v2 §1-5)", () => {
  it("접기 버튼이 펼침 상태를 바꾸고 항목 이름은 유지한다", async () => {
    const { view } = await renderApp()
    const toggle = view.getByRole("button", { name: "내비 접기" })
    expect(toggle.getAttribute("aria-expanded")).toBe("true")

    await click(toggle)

    const collapsed = view.getByRole("button", { name: "내비 펼치기" })
    expect(collapsed.getAttribute("aria-expanded")).toBe("false")
    expect(view.getByRole("link", { name: "주문" })).toBeTruthy()
  })
})

describe("접근성(axe-core, 색 대비 제외 — jsdom 에서 신뢰 못 함)", () => {
  const runAxe = () =>
    axe.run(document.body, { rules: { "color-contrast": { enabled: false } } })

  it("셸·홈 화면에 위반이 없다", async () => {
    const { view } = await renderApp()
    await eventually(() => view.getByRole("img", { name: "브로커 연동 상태: 정상" }))
    await eventually(() => view.getByRole("combobox", { name: "계좌" }))

    const result = await runAxe()

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })

  it("서랍을 연 상태에도 위반이 없다", async () => {
    const { view, body } = await renderApp()
    await click(view.getByRole("button", { name: "메뉴 열기" }))
    await findDialog(body)

    const result = await runAxe()

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })

  it("토스트가 떠 있어도 위반이 없다", async () => {
    const { view } = await renderApp()
    await eventually(() => view.getByRole("combobox", { name: "계좌" }))
    await act(async () => FakeEventSource.latest.emit("execution", EXECUTION_EVENT_DATA))

    const result = await runAxe()

    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })
})
