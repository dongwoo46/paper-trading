import { cn } from "cn"

export type DotState = "checking" | "ok" | "warn" | "error"

const STATE_TEXT: Record<DotState, string> = {
  checking: "확인 중",
  ok: "정상",
  warn: "주의",
  error: "오류",
}

const STATE_CLASS: Record<DotState, string> = {
  checking: "bg-muted-foreground/40",
  ok: "bg-signal-ok",
  warn: "bg-signal-warn",
  error: "bg-signal-down",
}

type StatusDotProps = {
  state: DotState
  /** 이름표 앞부분, 예: «브로커 연동 상태» → «브로커 연동 상태: 정상» */
  label: string
  className?: string
}

/** 상태 점: 색에만 기대지 않도록 이름표에 상태 글자를 넣음 */
export function StatusDot({ state, label, className }: StatusDotProps) {
  const text = `${label}: ${STATE_TEXT[state]}`
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      className={cn("inline-block size-2 shrink-0 rounded-full", STATE_CLASS[state], className)}
    />
  )
}
