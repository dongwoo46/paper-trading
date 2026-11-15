import type { KisBalancePosition, KisReconciliation } from "@/shared/api/kis-balance"
import type { DecimalString } from "@/shared/lib/decimal"

export type MismatchKind = "localOnly" | "brokerOnly" | "quantityDiffers"

export type ReconciliationRow = {
  kind: MismatchKind
  ticker: string
  /** 로컬 포지션 응답 원문, 없으면 null */
  localQuantity: DecimalString | null
  /** KIS 잔고 응답 원문, 없으면 null */
  brokerQuantity: DecimalString | null
}

type Holding = { ticker: string; quantity: DecimalString }

const quantityOf = (holdings: readonly Holding[] | undefined, ticker: string): DecimalString | null =>
  holdings?.find((holding) => holding.ticker === ticker)?.quantity ?? null

/** KisReconciliationResult 의 이름은 로컬 기준: missingInKis = 로컬에만, missingInLocal = 브로커에만. 수량은 두 응답 원문을 나란히 둘 뿐 차이를 계산하지 않음(FLAG-04) */
export function buildReconciliationRows(
  reconciliation: KisReconciliation,
  brokerPositions: readonly KisBalancePosition[],
  localPositions: readonly Holding[] | undefined
): ReconciliationRow[] {
  const groups: [MismatchKind, readonly string[]][] = [
    ["localOnly", reconciliation.missingInKis],
    ["brokerOnly", reconciliation.missingInLocal],
    ["quantityDiffers", reconciliation.quantityMismatch],
  ]
  return groups.flatMap(([kind, tickers]) =>
    tickers.map((ticker) => ({
      kind,
      ticker,
      localQuantity: kind === "brokerOnly" ? null : quantityOf(localPositions, ticker),
      brokerQuantity: kind === "localOnly" ? null : quantityOf(brokerPositions, ticker),
    }))
  )
}
