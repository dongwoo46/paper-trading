import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useSyncExternalStore } from "react"

import { orderAttemptStore } from "./order-attempt-store"

/** 주문 전송(RULE-04·EDGE-01): 시도 상태는 화면이 아닌 계좌별 저장소에 있어 계좌 왕복·대화상자 닫힘에도 키가 유지되고, 접수 여부를 모르는 동안에는 새 제출·초기화가 막힘 */
export function useOrderSubmit(accountId: number) {
  const queryClient = useQueryClient()
  const store = orderAttemptStore(queryClient, accountId)
  const attempt = useSyncExternalStore(store.subscribe, store.snapshot)

  // 폼이 새로 열릴 때 지난 확정·거절 기록은 정리(진행 중인 시도는 남김)
  useEffect(() => {
    store.clearSettled()
  }, [store])

  return {
    attempt,
    send: store.submit,
    reset: store.clear,
    /** «접수 여부 확인 필요» 에서 사람이 경고를 거쳐 새 주문 작성을 고를 때만 */
    abandon: store.abandon,
    /** 렌더 시점이 아닌 지금의 진행 여부(Esc 같은 즉시 이벤트 판단용) */
    isActive: store.isActive,
  }
}
