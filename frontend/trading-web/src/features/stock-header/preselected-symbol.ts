import { MARKET_TYPES, type MarketType } from "@/shared/api/market-type"
import type { SymbolChoice } from "@/shared/api/symbols"

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

const isMarketType = (value: unknown): value is MarketType =>
  typeof value === "string" && (MARKET_TYPES as readonly string[]).includes(value)

/** 라우터 이동 상태(location.state)로 넘어온 주문 대상(포지션 행 «주문»)을 읽음. 모양이 맞지 않으면 null 이라 임의 값이 주문 대상이 되지 않음 */
export function readPreselectedSymbol(state: unknown): SymbolChoice | null {
  const symbol = isRecord(state) ? state.symbol : null
  if (!isRecord(symbol)) return null
  const { ticker, name, marketType } = symbol
  if (typeof ticker !== "string" || ticker.trim() === "" || !isMarketType(marketType)) return null
  return { ticker, name: typeof name === "string" ? name : "", marketType }
}
