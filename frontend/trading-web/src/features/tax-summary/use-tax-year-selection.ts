import { useState } from "react"

import { isTaxYearUnclosed, recentTaxYears } from "@/shared/api/tax-summary"

export type TaxYearSelection = {
  /** 연도 선택 목록: 현지 올해부터 거꾸로 */
  years: readonly number[]
  taxYear: number
  /** 서버가 아직 끝나지 않은 해로 보는 연도(강제 재계산만 받음) */
  isUnclosed: boolean
  select: (taxYear: number) => void
}

/** 세금 요약 탭의 연도 선택. 탭 패널이 숨겨져도 값이 남도록 탭을 품은 화면이 들고 있음. 목록은 현지 연도, 강제 재계산 판정은 서버와 같은 UTC 연도(새해 KST 0~9시에 어긋나지 않게) */
export function useTaxYearSelection(): TaxYearSelection {
  // 올해는 마운트 때 한 번 정함(연도 목록이 화면 중에 바뀌지 않게)
  const [{ localYear, serverYear }] = useState(() => {
    const now = new Date()
    return { localYear: now.getFullYear(), serverYear: now.getUTCFullYear() }
  })
  const [taxYear, select] = useState(localYear)

  return {
    years: recentTaxYears(localYear),
    taxYear,
    isUnclosed: isTaxYearUnclosed(taxYear, serverYear),
    select,
  }
}
