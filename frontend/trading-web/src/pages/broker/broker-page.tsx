import { BrokerAccountsRegion } from "@/features/broker-accounts/broker-accounts-region"
import { BrokerStatusRegion } from "@/features/broker-status/broker-status-region"

export const BROKER_TITLE = "브로커 연동"

// v3 §3-1 고정 문구(재기획 7장 9번)
const NOTICE = "연동 계정은 조회와 시세 수신에만 쓰입니다. 실계좌 주문은 지원하지 않습니다."

/** v3 §3: 안내 줄 · KIS 모의 카드 · 연결 계좌. 토큰 상태·재발급·연결 확인·토스·호출 로그는 API 대기(§11)라 만들지 않음, 비밀값 입력 칸 없음 */
export function BrokerPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-medium">{BROKER_TITLE}</h1>
      <p className="text-sm text-muted-foreground">{NOTICE}</p>
      <BrokerStatusRegion />
      <BrokerAccountsRegion />
    </div>
  )
}
