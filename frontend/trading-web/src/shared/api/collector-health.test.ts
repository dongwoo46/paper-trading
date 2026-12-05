import { afterEach, describe, expect, it, vi } from "vitest"

import { ingestHealthBody, routingStatusBody } from "@/test/fixtures/backend-responses"
import { stubFetchRoutes } from "@/test/stub-fetch"

import { fetchIngestHealth, fetchRoutingStatus } from "./collector-health"

afterEach(() => {
  vi.unstubAllGlobals()
})

const INGEST_ROUTE = "/api/internal/kis/orderbook/ingest-health"
const ROUTING_ROUTE = "/api/subscriptions/routing-status"

describe("fetchIngestHealth — GET /api/internal/kis/orderbook/ingest-health", () => {
  it("수신·파싱 실패 수와 실패율·마지막 수신 경과를 받는다(실패율은 숫자 토큰 원문)", async () => {
    stubFetchRoutes({ [INGEST_ROUTE]: ingestHealthBody({ parseFailRatePct: "0.2500" }) })

    const health = await fetchIngestHealth()

    expect(health).toEqual({
      receivedCount: 1200,
      parseFailCount: 3,
      parseFailRatePct: "0.2500",
      lastReceivedAtMs: 1763168400000,
      lastReceivedAgeMs: 2500,
    })
  })

  it("아직 받은 적 없으면(null) 마지막 수신 두 칸이 null", async () => {
    stubFetchRoutes({
      [INGEST_ROUTE]: ingestHealthBody({ lastReceivedAtMs: "null", lastReceivedAgeMs: "null", receivedCount: "0" }),
    })

    const health = await fetchIngestHealth()

    expect(health.lastReceivedAtMs).toBeNull()
    expect(health.lastReceivedAgeMs).toBeNull()
  })

  it("필수 필드가 없거나 형이 다르면 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ [INGEST_ROUTE]: ingestHealthBody({ receivedCount: '"많음"' }) })

    await expect(fetchIngestHealth()).rejects.toMatchObject({ kind: "decode" })
  })
})

describe("fetchRoutingStatus — GET /api/subscriptions/routing-status?mode", () => {
  it("mode 를 쿼리로 보내고 슬롯·출처별 종목을 받는다", async () => {
    const fetchMock = stubFetchRoutes({
      [ROUTING_ROUTE]: routingStatusBody("paper", { manual: 2, favorites: 1, strategy: 3 }),
    })

    const routing = await fetchRoutingStatus("paper")

    expect(String(fetchMock.mock.calls[0][0])).toBe(`${ROUTING_ROUTE}?mode=paper`)
    expect(routing.ws).toEqual({ slotUsed: 3, slotMax: 41, symbols: ["005930", "000660", "035420"] })
    expect(routing.sources.manual).toHaveLength(2)
    expect(routing.sources.favorites).toHaveLength(1)
    expect(routing.sources.strategyPriority).toHaveLength(3)
  })

  it("200 이어도 status 가 ok 가 아니면(invalid_mode·internal_error) 응답 형식 오류로 거부한다", async () => {
    stubFetchRoutes({ [ROUTING_ROUTE]: routingStatusBody("paper", {}, "internal_error") })

    await expect(fetchRoutingStatus("paper")).rejects.toMatchObject({ kind: "decode" })
  })
})
