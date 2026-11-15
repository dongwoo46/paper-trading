import { act } from "react"
import { fireEvent } from "@testing-library/dom"

// 사용자 입력 대역, 갱신은 act 로 감싸 React 경고를 막음
export async function click(element: Element): Promise<void> {
  await act(async () => {
    fireEvent.click(element)
  })
}

export async function chooseOption(select: HTMLSelectElement, value: string): Promise<void> {
  await act(async () => {
    fireEvent.change(select, { target: { value } })
  })
}

/** 입력 칸에 글자를 넣는 사용자 입력 대역(기존 값을 바꿈) */
export async function changeText(input: Element, value: string): Promise<void> {
  await act(async () => {
    fireEvent.change(input, { target: { value } })
  })
}

export async function pressKey(target: Element | Document, key: string): Promise<void> {
  await act(async () => {
    fireEvent.keyDown(target, { key })
  })
}

/** 비동기 응답(fetch·쿼리 갱신)이 화면에 닿을 때까지 act 안에서 기다림, 실제 타이머 전용 */
export async function eventually(assertion: () => unknown, timeoutMs = 2000): Promise<void> {
  // Date 를 가짜로 바꾼 시험에서도 흐르도록 performance 시계 사용
  const deadline = performance.now() + timeoutMs
  for (;;) {
    try {
      assertion()
      return
    } catch (error) {
      if (performance.now() >= deadline) throw error
    }
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
    })
  }
}
