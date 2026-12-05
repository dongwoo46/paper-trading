import type { ReactNode } from "react"
import { cn } from "cn"

import type { DecimalTone } from "@/shared/lib/decimal"

// RULE-05: 색은 보조, 부호·글자는 호출하는 쪽이 함께 둠
const TONE_CLASS: Record<DecimalTone, string> = {
  rise: "text-tone-rise",
  fall: "text-tone-fall",
  flat: "",
}

/** 손익·등락 값에 상승·하락 tone 색을 입힘 */
export function ToneText({ tone, children }: { tone: DecimalTone; children: ReactNode }) {
  return <span className={cn(TONE_CLASS[tone])}>{children}</span>
}
