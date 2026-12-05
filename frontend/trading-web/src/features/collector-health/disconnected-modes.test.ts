import { describe, expect, it } from "vitest"

import type { KisWsHealth, SubscriptionStatus, WsConnectionStatus } from "@/shared/api/connection-status"

import { disconnectedModes } from "./disconnected-modes"

const status = (...modes: [string, WsConnectionStatus][]): SubscriptionStatus => ({
  totalWsSlotUsed: 0,
  totalWsSlotMax: 41,
  modes: modes.map(([mode, connectionStatus]) => ({ mode, connectionStatus })),
})

const health = (...rows: [string, WsConnectionStatus][]): KisWsHealth[] =>
  rows.map(([mode, state]) => ({ mode, status: state, lastConnectedAt: null, reconnectAttempts: 0 }))

describe("disconnectedModes — 한 모드라도 끊기면 그 모드 이름", () => {
  it("모두 연결됨이면 빈 목록", () => {
    expect(disconnectedModes(status(["paper", "CONNECTED"]), health(["paper", "CONNECTED"]))).toEqual([])
  })

  it("구독 상태에서 끊긴 모드를 모은다", () => {
    expect(disconnectedModes(status(["live", "DISCONNECTED"], ["paper", "CONNECTED"]), undefined)).toEqual(["live"])
  })

  it("WebSocket 연결 보고에서만 끊긴 모드도 모은다", () => {
    expect(disconnectedModes(status(["paper", "CONNECTED"]), health(["paper", "DISCONNECTED"]))).toEqual(["paper"])
  })

  it("두 보고가 같은 모드를 끊김으로 말해도 한 번만, 이름순으로", () => {
    expect(
      disconnectedModes(status(["paper", "DISCONNECTED"], ["live", "DISCONNECTED"]), health(["paper", "DISCONNECTED"]))
    ).toEqual(["live", "paper"])
  })

  it("재연결 중은 끊김이 아니다(스스로 되살아나는 중)", () => {
    expect(disconnectedModes(status(["paper", "RECONNECTING"]), health(["paper", "RECONNECTING"]))).toEqual([])
  })

  it("아직 못 받았으면(undefined) 끊겼다고 말하지 않는다", () => {
    expect(disconnectedModes(undefined, undefined)).toEqual([])
  })
})
