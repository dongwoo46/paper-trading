const pad = (value: number): string => String(value).padStart(2, "0")

/** 현지 달력 날짜 «YYYY-MM-DD», toISOString 은 UTC 날짜라 새벽(KST 0~9시)에 하루 전이 됨 */
export function localDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 표시 전용, ISO 시각(Z·오프셋 포함) → 브라우저 현지 «YYYY-MM-DD HH:MM:SS», 해석 못 하면 원문(지어내지 않음) */
export function formatLocalDateTime(iso: string | null | undefined): string {
  if (iso == null) return "-"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  return `${localDateString(date)} ${clock}`
}
