import { ApiError } from "@/shared/api/error"
import type { SubscriptionAction } from "@/shared/api/subscription-sources"

export type ChangeOutcome = { ok: boolean; title: string }

// 이미 그 상태여도 결과(구독 중·없음)는 같아 성공, 서버 상태 문자열은 collector 서비스들이 쓰는 값
const SUCCESS_STATUSES: Record<SubscriptionAction, readonly string[]> = {
  subscribe: ["added", "already_added", "already_exists"],
  unsubscribe: ["removed", "already_removed", "not_found"],
}

const SUCCESS_TITLE: Record<SubscriptionAction, string> = {
  subscribe: "구독했습니다",
  unsubscribe: "해지했습니다",
}

const INVALID_REASON = "요청 값이 올바르지 않습니다"

const FAILURE_REASON: Record<string, string> = {
  limit_exceeded: "구독 한도를 넘었습니다",
  not_in_catalog: "카탈로그에 없는 항목입니다",
  invalid_input: INVALID_REASON,
  invalid_symbol: INVALID_REASON,
  invalid_mode: INVALID_REASON,
}

/** 서버는 거절도 200 과 상태 문자열로 주므로 성공 목록에 있는 상태만 성공, 모르는 상태는 단정하지 않고 실패(v3 §8-3 토스트 문구) */
export function describeChange(action: SubscriptionAction, status: string): ChangeOutcome {
  if (SUCCESS_STATUSES[action].includes(status)) return { ok: true, title: SUCCESS_TITLE[action] }
  const reason = FAILURE_REASON[status] ?? `알 수 없는 응답 상태 ${status}`
  return { ok: false, title: `요청 실패: ${reason}` }
}

// 앞단 프록시가 먼저 시간 초과로 끊어 서버는 계속 돌 수 있는 상태 코드(주문 화면도 같은 코드를 «접수 확인 중» 으로 다룸)
const GATEWAY_STATUSES: readonly number[] = [502, 504]

/** 서버가 요청을 받았는지·끝났는지 모르는 실패(연결 끊김·제한 시간·게이트웨이 502·504), 실패로 단정하지 않고 «결과 확인 필요» 로 다룸 */
export function isResultUnknown(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false
  return error.kind === "network" || (error.kind === "http" && GATEWAY_STATUSES.includes(error.status))
}

/** 요청 자체가 실패, ApiError 가 아닌 예외는 메시지를 싣지 않음(원문 비노출) */
export function describeFailure(error: unknown): string {
  const reason = error instanceof ApiError ? error.userMessage : "요청을 처리하지 못했습니다"
  return `요청 실패: ${reason}`
}
