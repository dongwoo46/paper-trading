import { useState } from "react"

import {
  EMPTY_FILTER,
  periodError,
  toOrderListFilter,
  type HistoryFilterDraft,
  type SideFilter,
} from "./order-history-filter"
import { useOrderHistory } from "./use-order-history"

/** 거래 내역 필터 상태: 입력 중인 값(draft)과 적용된 값(applied)을 나누고, 적용된 값으로만 요청한다. 구분은 요청과 무관하게 바로 적용 */
export function useHistoryFilterState() {
  const [draft, setDraft] = useState<HistoryFilterDraft>(EMPTY_FILTER)
  const [applied, setApplied] = useState<HistoryFilterDraft>(EMPTY_FILTER)
  const [side, setSide] = useState<SideFilter>("ALL")
  const [page, setPage] = useState(1)
  // 오류 문구는 상태로 두지 않고 «조회를 시도했는가» 만 둠, 시도한 뒤에는 입력값에서 바로 계산해 값을 고치면 문구도 바로 사라짐(FE41)
  const [attempted, setAttempted] = useState(false)
  const error = attempted ? periodError(draft) : null
  const filter = toOrderListFilter(applied)
  const query = useOrderHistory(filter)

  // 요청 조건이 그대로면 키가 같아 새 요청이 안 나가므로 «조회» 는 다시 받기로 처리
  const apply = (next: HistoryFilterDraft) => {
    setDraft(next)
    setPage(1)
    if (JSON.stringify(toOrderListFilter(next)) === JSON.stringify(filter)) void query.refetch()
    setApplied(next)
  }

  const submit = () => {
    const isInvalid = periodError(draft) !== null
    setAttempted(isInvalid)
    if (!isInvalid) apply(draft)
  }

  const reset = () => {
    setAttempted(false)
    setSide("ALL")
    apply(EMPTY_FILTER)
  }

  const changeSide = (next: SideFilter) => {
    setSide(next)
    setPage(1)
  }

  return { draft, setDraft, side, changeSide, page, setPage, error, submit, reset, query }
}
