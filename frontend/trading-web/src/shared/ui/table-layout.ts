export type ColumnAlign = "left" | "right" | "center"

// RULE-08: 숫자 오른쪽, 텍스트 왼쪽, 배지 가운데
export const ALIGN_CLASS: Record<ColumnAlign, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
}

/** EDGE-09: 좁은 폭에서 가로 스크롤(Table 틀의 overflow-x-auto)하는 동안 첫 열 고정, 열은 지우지 않음 */
export const STICKY_FIRST_COLUMN = "sticky left-0 bg-background"
