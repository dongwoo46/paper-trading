import type { SelectableTradingMode } from "@/shared/api/accounts"

// v3 §2-3: 계좌 선택·배지의 모드 표기
export const TRADING_MODE_LABEL: Record<SelectableTradingMode, string> = {
  LOCAL: "LOCAL",
  KIS_PAPER: "KIS 모의",
}
