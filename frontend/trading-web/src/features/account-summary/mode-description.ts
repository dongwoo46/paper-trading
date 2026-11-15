import type { SelectableTradingMode } from "@/shared/api/accounts"

// v2 §3-2: 모드별 설명 한 줄(계좌 카드·계좌 요약 공용)
export const MODE_DESCRIPTION: Record<SelectableTradingMode, string> = {
  LOCAL: "로컬 체결 엔진",
  KIS_PAPER: "한국투자증권 모의투자 연동",
}
