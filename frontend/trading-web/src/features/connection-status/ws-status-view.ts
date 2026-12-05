import type { WsConnectionStatus } from "@/shared/api/connection-status"

/** WebSocket 연결 상태 표시 글자, 홈·브로커·수집 현황이 같은 글자를 씀 */
export const WS_STATUS_LABEL: Record<WsConnectionStatus, string> = {
  CONNECTED: "연결됨",
  RECONNECTING: "재연결 중",
  DISCONNECTED: "끊김",
}

/** 색에만 기대지 않도록 배지 안에 WS_STATUS_LABEL 글자가 함께 들어감 */
export const WS_STATUS_BADGE: Record<WsConnectionStatus, "outline" | "secondary" | "destructive"> = {
  CONNECTED: "outline",
  RECONNECTING: "secondary",
  DISCONNECTED: "destructive",
}
