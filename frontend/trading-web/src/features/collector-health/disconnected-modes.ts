import type { KisWsHealth, SubscriptionStatus } from "@/shared/api/connection-status"

/**
 * 끊긴(DISCONNECTED) 모드 이름, 구독 상태와 WebSocket 연결 보고 어느 쪽이든 끊김이라 하면 포함(한 모드라도 끊기면 카드 상단 오류 줄, 사람 결정 2026-11-16).
 * 재연결 중은 스스로 되살아나는 중이라 끊김이 아니고, 아직 못 받은 보고(undefined)는 끊겼다고 말하지 않음
 */
export function disconnectedModes(
  status: SubscriptionStatus | undefined,
  wsHealth: readonly KisWsHealth[] | undefined
): string[] {
  const fromStatus = (status?.modes ?? []).filter((item) => item.connectionStatus === "DISCONNECTED").map((item) => item.mode)
  const fromHealth = (wsHealth ?? []).filter((item) => item.status === "DISCONNECTED").map((item) => item.mode)
  return [...new Set([...fromStatus, ...fromHealth])].sort()
}
