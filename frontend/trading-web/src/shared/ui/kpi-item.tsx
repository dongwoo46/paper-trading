import { useId, type ReactNode } from "react"

type KpiItemProps = {
  label: string
  value: ReactNode
  /** 값 아래 보조 문구(식 설명·기준일 등) */
  note?: string
}

/** 요약 지표 한 칸: 이름·값·보조 문구, 이름으로 묶어 읽힘 */
export function KpiItem({ label, value, note }: KpiItemProps) {
  const labelId = useId()

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1">
      <span id={labelId} className="text-sm text-muted-foreground">
        {label}
      </span>
      <span className="text-lg font-medium tabular-nums">{value}</span>
      {note !== undefined && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  )
}
