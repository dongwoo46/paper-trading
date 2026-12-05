// 시험 전용 응답 본문. 모양은 백엔드 DTO 정의(development-plan §4-1)에서 만들고, 금액은 숫자 토큰 그대로 둔다.
// trading-api AccountResponse.kt · collector-api WsHealthSnapshotResponse / SubscriptionStatusResponse · ExecutionSseEvent.kt

const account = (
  id: number,
  accountName: string,
  tradingMode: string,
  isActive = true,
  externalAccountId: string | null = null
) =>
  `{"id":${id},"accountName":"${accountName}","accountType":"STOCK","tradingMode":"${tradingMode}","source":"LOCAL","deposit":1000000,"availableDeposit":900000.5,"lockedDeposit":99999.5,"baseCurrency":"KRW","externalAccountId":${externalAccountId === null ? "null" : `"${externalAccountId}"`},"isActive":${isActive},"createdAt":"2026-11-15T01:00:00Z","updatedAt":null}`

export const ACCOUNT_LOCAL = account(1, "로컬 주식", "LOCAL")
export const ACCOUNT_KIS_PAPER = account(2, "KIS 모의", "KIS_PAPER")
export const ACCOUNT_KIS_PAPER_NUMBERED = account(2, "KIS 모의", "KIS_PAPER", true, "12345678-01")
export const ACCOUNT_KIS_LIVE = account(3, "KIS 실계좌", "KIS_LIVE")
export const ACCOUNT_UPBIT_LIVE = account(4, "업비트 실계좌", "UPBIT_LIVE")
export const ACCOUNT_INACTIVE_LOCAL = account(5, "정리한 계좌", "LOCAL", false)

export const accountListBody = (...items: string[]) => `[${items.join(",")}]`

export const wsHealthBody = (...statuses: string[]) =>
  `[${statuses
    .map(
      (status, index) =>
        `{"mode":"MODE_${index}","status":"${status}","lastConnectedAt":"2026-11-15T01:00:00Z","reconnectAttempts":${index}}`
    )
    .join(",")}]`

export const subscriptionStatusBody = (...statuses: string[]) =>
  `{"generatedAt":"2026-11-15T01:00:00Z","totalWsSlotUsed":3,"totalWsSlotMax":41,"modes":[${statuses
    .map(
      (status, index) =>
        `{"mode":"MODE_${index}","connectionStatus":"${status}","lastConnectedAt":null,"reconnectAttempts":0,"wsSymbols":[],"restSymbols":[],"wsSlotUsed":0,"wsSlotMax":41}`
    )
    .join(",")}]}`

export const SUBSCRIPTION_STATUS_BODY =
  '{"generatedAt":"2026-11-15T01:00:00Z","totalWsSlotUsed":3,"totalWsSlotMax":41,"modes":[{"mode":"KIS_PAPER","connectionStatus":"CONNECTED","lastConnectedAt":null,"reconnectAttempts":0,"wsSymbols":["005930"],"restSymbols":[],"wsSlotUsed":3,"wsSlotMax":41}]}'

export const EXECUTION_EVENT_DATA =
  '{"executionId":10,"orderId":7,"ticker":"005930","tickerName":null,"side":"BUY","quantity":"10","price":"71000.5000","fee":"1E-8","currency":"KRW","executedAt":"2026-11-15T01:02:03Z"}'


// 아래는 step-4 원장 화면용. 값은 JSON 토큰 원문(숫자 토큰 그대로)으로 적고 overrides 로 덮는다.
// trading-api PositionResponse.kt · OrderResponse.kt · PortfolioSnapshotDto.kt(DailyBalanceResponse) · KisAccountBalanceResult.kt · collector-api MarketFeatureResponse.kt
const jsonObject = (fields: Record<string, string>) =>
  `{${Object.entries(fields)
    .map(([key, token]) => `"${key}":${token}`)
    .join(",")}}`

export type Tokens = Record<string, string>

export const position = (overrides: Tokens = {}) =>
  jsonObject({
    ticker: '"005930"',
    marketType: '"KOSPI"',
    quantity: "10",
    orderableQuantity: "7",
    lockedQuantity: "3",
    avgBuyPrice: "70000.5000",
    currentPrice: "71000",
    evaluationAmount: "710000",
    unrealizedPnl: "9995.0000",
    returnRate: "0.014286",
    priceSource: '"REDIS_LIVE"',
    priceUpdatedAt: '"2026-11-15T01:02:03Z"',
    ...overrides,
  })

export const listBody = (...items: string[]) => `[${items.join(",")}]`

export const orderItem = (overrides: Tokens = {}) =>
  jsonObject({
    orderId: "7",
    ticker: '"005930"',
    marketType: '"KOSPI"',
    orderType: '"LIMIT"',
    orderSide: '"BUY"',
    orderCondition: '"DAY"',
    orderStatus: '"PENDING"',
    quantity: "10",
    filledQuantity: "0",
    limitPrice: "71000.5000",
    avgFilledPrice: "null",
    fee: "0",
    createdAt: '"2026-11-15T01:02:03Z"',
    ...overrides,
  })

export const dailyBalance = (overrides: Tokens = {}) =>
  jsonObject({
    businessDate: '"2026-11-14"',
    cashBalance: "900000.5",
    stockMarketValue: "710000",
    totalAssetValue: "1610000.5",
    pnlAmount: "610000.5",
    pnlRate: "0.610001",
    ...overrides,
  })

export const kisBalanceBody = (
  reconciliation: { missingInLocal?: string[]; missingInKis?: string[]; quantityMismatch?: string[] } = {},
  positions: { ticker: string; quantity: string }[] = []
) => {
  const list = (items: string[] = []) => `[${items.map((item) => `"${item}"`).join(",")}]`
  const rows = positions.map(({ ticker, quantity }) =>
    jsonObject({
      ticker: `"${ticker}"`,
      quantity,
      avgPrice: "70000",
      currentPrice: "71000",
      marketValue: "710000",
      unrealizedPnl: "10000",
      returnRate: "1.43",
    })
  )
  return jsonObject({
    accountId: "2",
    source: '"KIS"',
    mode: '"PAPER"',
    asOf: '"2026-11-15T01:05:06+09:00"',
    cashBalance: "500000",
    marketValue: "710000",
    unrealizedPnl: "10000",
    returnRate: "1.43",
    positions: `[${rows.join(",")}]`,
    reconciliation: jsonObject({
      missingInLocal: list(reconciliation.missingInLocal),
      missingInKis: list(reconciliation.missingInKis),
      quantityMismatch: list(reconciliation.quantityMismatch),
    }),
  })
}

export const marketFeatureBody = (close = '"71000.5000"', asOf = "2026-11-15T01:02:03.123Z") =>
  jsonObject({
    symbol: '"005930"',
    asOf: `"${asOf}"`,
    features: `[${jsonObject({
      window: '"1m"',
      open: '"70000"',
      high: '"72000"',
      low: '"69000"',
      close,
      returnRate: '"0.01"',
      volume: '"100"',
      tradeValue: '"7100000"',
      vwap: '"71000"',
      buyVolume: '"60"',
      sellVolume: '"40"',
      tradeImbalance: '"0.2"',
      tickCount: "12",
      startedAt: `"${asOf}"`,
      updatedAt: `"${asOf}"`,
    })}]`,
  })

// 종목 목록: collector-api KrSymbolResponse.kt({symbol,name,market}) · YfinanceCatalogDto.kt(YfinanceSymbolResponse, 검색은 {items,returnedCount,totalCatalogCount,totalSubscribedCount})
export const krSymbol = (symbol: string, name: string, market = "KOSPI") =>
  JSON.stringify({ symbol, name, market })

export const catalogSymbol = (ticker: string, name: string, market = "US") =>
  JSON.stringify({
    ticker,
    name,
    market,
    enabled: true,
    isDefault: false,
    fetchedUntilDate: null,
    lastCollectedAt: null,
  })

export const catalogSearchBody = (...items: string[]) =>
  `{"items":[${items.join(",")}],"returnedCount":${items.length},"totalCatalogCount":29,"totalSubscribedCount":20}`

// 아래는 step-5 조회 화면용. trading-api OrderResponse.kt(ExecutionResponse) · TaxSummaryDto.kt(TaxSummaryResponse)
export const executionItem = (overrides: Tokens = {}) =>
  jsonObject({
    executionId: "31",
    executedQuantity: "4.5",
    executedPrice: "71000.5000",
    fee: "12.5",
    executedAt: '"2026-11-15T01:03:04Z"',
    ...overrides,
  })

export const taxSummaryItem = (overrides: Tokens = {}) =>
  jsonObject({
    id: "3",
    accountId: "1",
    taxYear: "2025",
    totalRealizedPnl: "1234567.8900",
    taxablePnl: "1200000",
    estimatedTax: "1E-8",
    status: '"DRAFT"',
    computedAt: '"2026-01-02T03:04:05Z"',
    ...overrides,
  })

/** trading-api 오류 본문 {status, code, message} (ApiErrorResponse.kt) */
export const apiErrorBody = (status: number, code: string, message = "오류") =>
  JSON.stringify({ status, code, message })

// 아래는 step-6 브로커·수집·구독 관리용. 모양은 collector-api 컨트롤러·DTO 소스에서 만듦.
// WsHealthSnapshotResponse(KisWsHealthController.kt) · SubscriptionStatusResponse.kt · RoutingStatusResponse(SubscriptionRoutingService.kt) · OrderbookIngestHealthResponse.kt

/** 모드 값은 서버가 쓰는 소문자 paper·live(KisProperties.normalizedModes) */
export const wsHealthModes = (...rows: { mode: string; status: string; lastConnectedAt?: string | null; reconnectAttempts?: number }[]) =>
  `[${rows
    .map(({ mode, status, lastConnectedAt = "2026-11-15T01:00:00Z", reconnectAttempts = 0 }) =>
      jsonObject({
        mode: `"${mode}"`,
        status: `"${status}"`,
        lastConnectedAt: lastConnectedAt === null ? "null" : `"${lastConnectedAt}"`,
        reconnectAttempts: String(reconnectAttempts),
      })
    )
    .join(",")}]`

export const subscriptionStatusModes = (
  totalUsed: number,
  totalMax: number,
  ...rows: { mode: string; connectionStatus: string }[]
) =>
  jsonObject({
    generatedAt: '"2026-11-15T01:00:00Z"',
    totalWsSlotUsed: String(totalUsed),
    totalWsSlotMax: String(totalMax),
    modes: `[${rows
      .map(({ mode, connectionStatus }) =>
        jsonObject({
          mode: `"${mode}"`,
          connectionStatus: `"${connectionStatus}"`,
          lastConnectedAt: "null",
          reconnectAttempts: "0",
          wsSymbols: "[]",
          restSymbols: "[]",
          wsSlotUsed: "0",
          wsSlotMax: "41",
        })
      )
      .join(",")}]`,
  })

export const routingStatusBody = (
  mode = "paper",
  counts: { manual?: number; favorites?: number; strategy?: number } = {},
  status = "ok"
) => {
  const list = (count = 0) => `[${Array.from({ length: count }, (_, i) => `"S${i}"`).join(",")}]`
  return jsonObject({
    generatedAt: '"2026-11-15T01:00:00Z"',
    mode: `"${mode}"`,
    ws: jsonObject({ slotUsed: "3", slotMax: "41", symbols: '["005930","000660","035420"]' }),
    rest: jsonObject({ slotUsed: "0", slotMax: "0", symbols: "[]" }),
    sources: jsonObject({
      manual: list(counts.manual),
      favorites: list(counts.favorites),
      strategyPriority: list(counts.strategy),
    }),
    status: `"${status}"`,
  })
}

/** parseFailRatePct 는 서버가 Double 로 줌(금액 아님), JSON 숫자 토큰 */
export const ingestHealthBody = (overrides: Tokens = {}) =>
  jsonObject({
    receivedCount: "1200",
    parseFailCount: "3",
    parseFailRatePct: "0.25",
    lastReceivedAtMs: "1763168400000",
    lastReceivedAgeMs: "2500",
    ...overrides,
  })

// 구독 관리: KisSymbolCatalogController.kt(타입 없는 Map) · KisSubscriptionController.kt · UpbitMarketController.kt · PykrxCatalogController.kt · YfinanceCatalogController.kt · FredController.kt
const catalogEnvelope = (items: string[], extra: Tokens = {}) =>
  jsonObject({
    items: `[${items.join(",")}]`,
    returnedCount: String(items.length),
    totalCatalogCount: "2500",
    totalSubscribedCount: "2",
    ...extra,
  })

export const kisCatalogBody = (...rows: [string, string, string][]) =>
  catalogEnvelope(
    rows.map(([symbol, name, market]) => JSON.stringify({ symbol, name, market })),
    { mode: '"paper"', channel: '"ws"' }
  )

/** KisSubscriptionController.list: 모드별 구독 코드 */
export const kisSubscriptionsBody = (modes: Record<string, string[]>) => JSON.stringify(modes)

export const kisSubscriptionChangeBody = (status: string, mode = "paper", symbol = "005930") =>
  jsonObject({
    status: `"${status}"`,
    mode: `"${mode}"`,
    symbol: `"${symbol}"`,
    totalRegistrations: "6",
    maxRegistrations: "41",
    subscriptions: JSON.stringify({ [mode]: [symbol] }),
  })

const collectedAt = { fetchedUntilDate: "null", lastCollectedAt: "null" } as const

export const upbitMarket = (market: string, name: string, enabled: boolean) =>
  JSON.stringify({ market, name, marketGroup: market.split("-")[0], enabled, isDefault: false })

export const upbitCatalogBody = (...items: string[]) => catalogEnvelope(items)

export const pykrxSymbol = (symbol: string, name: string, enabled: boolean, market = "KOSPI") =>
  jsonObject({
    symbol: `"${symbol}"`,
    name: `"${name}"`,
    market: `"${market}"`,
    enabled: String(enabled),
    isDefault: "false",
    ...collectedAt,
  })

export const yfinanceSymbol = (ticker: string, name: string, enabled: boolean, market = "US") =>
  jsonObject({
    ticker: `"${ticker}"`,
    name: `"${name}"`,
    market: `"${market}"`,
    enabled: String(enabled),
    isDefault: "false",
    ...collectedAt,
  })

export const fredSeries = (seriesId: string, title: string, enabled: boolean, category = "Interest Rates") =>
  JSON.stringify({ seriesId, title, category, frequency: "Daily", units: "Percent", enabled, isDefault: false })

export const symbolCatalogBody = (...items: string[]) => catalogEnvelope(items)

/** 선택 변경 응답 {status, <키>, totalSelected} (UpbitMarketSelectionChangeResponse 등) */
export const selectionChangeBody = (status: string, key: string, value: string) =>
  jsonObject({ status: `"${status}"`, [key]: `"${value}"`, totalSelected: "3" })

/** quant-worker CollectDailyResponse(app.py) */
export const collectDailyBody = (overrides: Tokens = {}) =>
  jsonObject({
    provider: '"pykrx"',
    symbols: "10",
    success_symbols: "8",
    failed_symbols: "2",
    total_rows_inserted: "12345",
    start: '"2010-01-01"',
    end: '"2026-11-15"',
    ...overrides,
  })
