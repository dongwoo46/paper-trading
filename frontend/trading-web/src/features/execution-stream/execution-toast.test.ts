import { describe, expect, it } from "vitest"

import { EXECUTION_EVENT_DATA } from "@/test/fixtures/backend-responses"

import { appendToast, MAX_TOASTS, toastContentFromData, type Toast, type ToastKind } from "./execution-toast"

const toast = (id: number, kind: ToastKind = "notice"): Toast => ({
  id,
  kind,
  tone: kind === "execution" ? "buy" : "neutral",
  title: `알림 ${id}`,
  detail: null,
  note: null,
})

const full = (kind: ToastKind, firstId: number) =>
  Array.from({ length: MAX_TOASTS }, (_, index) => toast(firstId + index, kind))

describe("appendToast — 종류(체결·알림)별 최대 개수", () => {
  it("같은 종류끼리는 최대 개수를 넘으면 가장 오래된 것부터 뺀다(체결끼리 5칸, 수정 전과 같음)", () => {
    const next = appendToast(full("execution", 1), toast(99, "execution"))

    expect(next).toHaveLength(MAX_TOASTS)
    expect(next[0].id).toBe(2)
    expect(next[MAX_TOASTS - 1].id).toBe(99)
  })

  it("알림끼리도 같다", () => {
    const next = appendToast(full("notice", 1), toast(99, "notice"))

    expect(next.map((item) => item.id)).toEqual([2, 3, 4, 5, 99])
  })

  it("알림이 가득 찬 뒤 더 쌓여도 체결 알림은 하나도 밀려나지 않는다(R1-C1)", () => {
    let list: Toast[] = [toast(1, "execution"), toast(2, "execution")]
    for (let id = 10; id < 10 + MAX_TOASTS + 3; id += 1) list = appendToast(list, toast(id, "notice"))

    expect(list.filter((item) => item.kind === "execution").map((item) => item.id)).toEqual([1, 2])
    expect(list.filter((item) => item.kind === "notice")).toHaveLength(MAX_TOASTS)
  })

  it("반대로 체결이 가득 차 넘쳐도 알림(구독 결과 등)은 밀려나지 않는다", () => {
    let list: Toast[] = [toast(1, "notice")]
    for (let id = 10; id < 10 + MAX_TOASTS + 3; id += 1) list = appendToast(list, toast(id, "execution"))

    expect(list.filter((item) => item.kind === "notice").map((item) => item.id)).toEqual([1])
    expect(list.filter((item) => item.kind === "execution")).toHaveLength(MAX_TOASTS)
  })

  it("두 종류가 섞여도 쌓인 순서는 그대로다(서로 자리를 바꾸지 않음)", () => {
    const list = [toast(1, "execution"), toast(2, "notice")]

    expect(appendToast(list, toast(3, "execution")).map((item) => item.id)).toEqual([1, 2, 3])
  })

  it("neutral 톤 알림도 목록에 그대로 들어간다(체결 아닌 알림)", () => {
    expect(appendToast([], toast(1))).toEqual([toast(1)])
  })
})

describe("toastContentFromData", () => {
  it("체결 데이터는 체결 종류의 매수 알림 내용으로 바뀐다", () => {
    const content = toastContentFromData(EXECUTION_EVENT_DATA)

    expect(content).toMatchObject({ kind: "execution", tone: "buy", title: "매수 체결", note: "주문 번호 7" })
  })

  it("해석할 수 없는 데이터는 체결 종류의 오류 안내 알림이 된다(체결 스트림의 일이라 체결 칸을 씀)", () => {
    expect(toastContentFromData("not json")).toEqual({
      kind: "execution",
      tone: "error",
      title: "체결 알림을 해석하지 못했습니다",
      detail: null,
      note: null,
    })
  })
})
