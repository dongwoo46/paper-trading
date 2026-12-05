import { afterEach, describe, expect, it, vi } from "vitest"

import {
  SUBSCRIPTION_STATUS_BODY,
  wsHealthBody,
  wsHealthModes,
} from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { fetchKisWsHealth, fetchSubscriptionStatus } from "./connection-status"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("fetchKisWsHealth — GET /api/kis/ws/health", () => {
  it("모드별 연결 상태 목록을 돌려준다", async () => {
    stubFetchRoutes({
      "/api/kis/ws/health": wsHealthBody("CONNECTED", "RECONNECTING"),
    })

    const health = await fetchKisWsHealth()

    expect(health.map((item) => item.status)).toEqual([
      "CONNECTED",
      "RECONNECTING",
    ])
  })

  it("마지막 연결 시각(없으면 null)과 재연결 시도 횟수도 받는다", async () => {
    stubFetchRoutes({
      "/api/kis/ws/health": wsHealthModes(
        { mode: "paper", status: "CONNECTED", lastConnectedAt: "2026-11-15T01:00:00Z", reconnectAttempts: 2 },
        { mode: "live", status: "DISCONNECTED", lastConnectedAt: null }
      ),
    })

    const health = await fetchKisWsHealth()

    expect(health).toEqual([
      { mode: "paper", status: "CONNECTED", lastConnectedAt: "2026-11-15T01:00:00Z", reconnectAttempts: 2 },
      { mode: "live", status: "DISCONNECTED", lastConnectedAt: null, reconnectAttempts: 0 },
    ])
  })

  it("모르는 상태 값은 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ "/api/kis/ws/health": wsHealthBody("STARTING") })

    await expect(fetchKisWsHealth()).rejects.toMatchObject({ kind: "decode" })
  })
})

describe("fetchSubscriptionStatus — GET /api/subscriptions/status", () => {
  it("응답을 읽으면 성공이다", async () => {
    stubFetchRoutes({ "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY })

    const status = await fetchSubscriptionStatus()

    expect(status.totalWsSlotUsed).toBe(3)
    expect(status.totalWsSlotMax).toBe(41)
    expect(status.modes).toEqual([
      { mode: "KIS_PAPER", connectionStatus: "CONNECTED" },
    ])
  })

  it("모르는 연결 상태 값은 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({
      "/api/subscriptions/status": SUBSCRIPTION_STATUS_BODY.replace('"CONNECTED"', '"STARTING"'),
    })

    await expect(fetchSubscriptionStatus()).rejects.toMatchObject({ kind: "decode" })
  })

  it("본문이 배열이면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ "/api/subscriptions/status": "[]" })

    await expect(fetchSubscriptionStatus()).rejects.toMatchObject({
      kind: "decode",
    })
  })
})
