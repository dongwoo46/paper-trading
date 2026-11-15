import {
  decodeArray,
  decodeObject,
  decodeOneOf,
  decodeSafeInteger,
  decodeString,
} from "./decode"
import { requestJson } from "./http"

export const WS_CONNECTION_STATUSES = ["CONNECTED", "DISCONNECTED", "RECONNECTING"] as const
export type WsConnectionStatus = (typeof WS_CONNECTION_STATUSES)[number]

export type KisWsHealth = { mode: string; status: WsConnectionStatus }

export type SubscriptionStatus = {
  totalWsSlotUsed: number
  totalWsSlotMax: number
  modes: { mode: string; connectionStatus: WsConnectionStatus }[]
}

const decodeKisWsHealth = decodeArray(
  decodeObject<KisWsHealth>({
    mode: decodeString,
    status: decodeOneOf(WS_CONNECTION_STATUSES),
  })
)

const decodeSubscriptionStatus = decodeObject<SubscriptionStatus>({
  totalWsSlotUsed: decodeSafeInteger,
  totalWsSlotMax: decodeSafeInteger,
  modes: decodeArray(
    decodeObject({ mode: decodeString, connectionStatus: decodeOneOf(WS_CONNECTION_STATUSES) })
  ),
})

/** collector-api GET /api/kis/ws/health (KIS 시세 WebSocket) */
export function fetchKisWsHealth(signal?: AbortSignal): Promise<KisWsHealth[]> {
  return requestJson("/api/kis/ws/health", decodeKisWsHealth, { signal })
}

/** collector-api GET /api/subscriptions/status */
export function fetchSubscriptionStatus(signal?: AbortSignal): Promise<SubscriptionStatus> {
  return requestJson("/api/subscriptions/status", decodeSubscriptionStatus, { signal })
}
