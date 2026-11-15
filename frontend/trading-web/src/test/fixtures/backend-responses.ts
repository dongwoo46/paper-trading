// 시험 전용 응답 본문. 모양은 백엔드 DTO 정의(development-plan §4-1)에서 만들고, 금액은 숫자 토큰 그대로 둔다.
// trading-api AccountResponse.kt · collector-api WsHealthSnapshotResponse / SubscriptionStatusResponse · ExecutionSseEvent.kt

const account = (
  id: number,
  accountName: string,
  tradingMode: string,
  isActive = true
) =>
  `{"id":${id},"accountName":"${accountName}","accountType":"STOCK","tradingMode":"${tradingMode}","source":"LOCAL","deposit":1000000,"availableDeposit":900000.5,"lockedDeposit":99999.5,"baseCurrency":"KRW","externalAccountId":null,"isActive":${isActive},"createdAt":"2026-11-15T01:00:00Z","updatedAt":null}`

export const ACCOUNT_LOCAL = account(1, "로컬 주식", "LOCAL")
export const ACCOUNT_KIS_PAPER = account(2, "KIS 모의", "KIS_PAPER")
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
