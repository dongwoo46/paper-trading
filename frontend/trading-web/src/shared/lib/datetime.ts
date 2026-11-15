const pad = (value: number): string => String(value).padStart(2, "0")

/** 현지 달력 날짜 «YYYY-MM-DD», toISOString 은 UTC 날짜라 새벽(KST 0~9시)에 하루 전이 됨 */
export function localDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const MS_PER_SECOND = 1000
const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 3_600_000

// 나눗셈 몫을 나머지 연산으로 내림(Math 금지 소스 검사, 안전 정수 입력)
const wholeUnits = (ms: number, unit: number): number => (ms - (ms % unit)) / unit

/** 표시 전용 경과 시간, 가장 큰 단위 하나만(1초 미만 «Nms 전», 이하 «N초·분·시간 전»), 값 없음 «-» */
export function formatElapsedMs(ms: number | null | undefined): string {
  if (ms == null) return "-"
  if (ms < MS_PER_SECOND) return `${ms}ms 전`
  if (ms < MS_PER_MINUTE) return `${wholeUnits(ms, MS_PER_SECOND)}초 전`
  if (ms < MS_PER_HOUR) return `${wholeUnits(ms, MS_PER_MINUTE)}분 전`
  return `${wholeUnits(ms, MS_PER_HOUR)}시간 전`
}

/** 표시 전용, ISO 시각(Z·오프셋 포함) → 브라우저 현지 «YYYY-MM-DD HH:MM:SS», 해석 못 하면 원문(지어내지 않음) */
export function formatLocalDateTime(iso: string | null | undefined): string {
  if (iso == null) return "-"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  return `${localDateString(date)} ${clock}`
}
