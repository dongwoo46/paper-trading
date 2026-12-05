import { useCallback, useEffect, useRef, useState } from "react"

import {
  appendToast,
  TOAST_LIFETIME_MS,
  type Toast,
  type KindedToastContent,
} from "./execution-toast"

/** 토스트 목록 상태 + 개수 상한 + 자동 닫힘 타이머 */
export function useToastList() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer !== undefined) clearTimeout(timer)
    timers.current.delete(id)
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (content: KindedToastContent) => {
      const id = nextId.current++
      setToasts((list) => appendToast(list, { id, ...content }))
      timers.current.set(id, setTimeout(() => dismiss(id), TOAST_LIFETIME_MS))
    },
    [dismiss]
  )

  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const timer of pending.values()) clearTimeout(timer)
      pending.clear()
    }
  }, [])

  return { toasts, push, dismiss }
}
