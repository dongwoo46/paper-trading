import type { DailyBalance } from "@/shared/api/daily-balances"

export const NO_DAILY_BALANCE_MESSAGE = "일별 잔고가 없어 표시할 수 없습니다"

/** KPI 위의 기준일 줄(DEC-06): 일별 잔고는 «현재» 값이 아니라 «YYYY-MM-DD 기준», 없으면 빈 상태 문구 */
export function BalanceBasisLine({ latest }: { latest: DailyBalance | null }) {
  return (
    <p className="text-sm text-muted-foreground">
      {latest === null ? NO_DAILY_BALANCE_MESSAGE : `${latest.businessDate} 기준`}
    </p>
  )
}
