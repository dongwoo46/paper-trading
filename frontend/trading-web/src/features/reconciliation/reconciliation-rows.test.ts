import { describe, expect, it } from "vitest"

import type { KisReconciliation } from "@/shared/api/kis-balance"
import { requireDecimal } from "@/shared/lib/decimal"

import { buildReconciliationRows } from "./reconciliation-rows"

const quantity = requireDecimal

const NONE: KisReconciliation = { missingInLocal: [], missingInKis: [], quantityMismatch: [] }

describe("buildReconciliationRows — 응답의 세 목록을 표 행으로(수량은 두 응답 원문 그대로, 차이 계산 없음)", () => {
  const broker = [
    { ticker: "000660", quantity: quantity("5") },
    { ticker: "035420", quantity: quantity("12.5000") },
  ]
  const local = [
    { ticker: "005930", quantity: quantity("10") },
    { ticker: "035420", quantity: quantity("3") },
  ]
  const reconciliation: KisReconciliation = {
    missingInLocal: ["000660"],
    missingInKis: ["005930"],
    quantityMismatch: ["035420"],
  }

  it("missingInKis 는 «로컬에만», missingInLocal 은 «브로커에만» 이고 순서는 로컬에만 → 브로커에만 → 수량 다름", () => {
    const rows = buildReconciliationRows(reconciliation, broker, local)

    expect(rows.map((row) => [row.kind, row.ticker])).toEqual([
      ["localOnly", "005930"],
      ["brokerOnly", "000660"],
      ["quantityDiffers", "035420"],
    ])
  })

  it("로컬 수량은 포지션 응답, 브로커 수량은 KIS 잔고 응답 원문이고 없는 쪽은 null", () => {
    const rows = buildReconciliationRows(reconciliation, broker, local)

    expect(rows.map((row) => [row.localQuantity, row.brokerQuantity])).toEqual([
      ["10", null],
      [null, "5"],
      ["3", "12.5000"],
    ])
  })

  it("로컬 포지션을 아직 못 받았으면 로컬 수량을 지어내지 않고 null", () => {
    const rows = buildReconciliationRows(reconciliation, broker, undefined)

    expect(rows.map((row) => row.localQuantity)).toEqual([null, null, null])
    expect(rows.map((row) => row.brokerQuantity)).toEqual([null, "5", "12.5000"])
  })

  it("불일치가 없으면 행이 없다", () => {
    expect(buildReconciliationRows(NONE, broker, local)).toEqual([])
  })

  it("상대 쪽 목록에서 종목을 못 찾으면 null(조용히 0 으로 메우지 않음)", () => {
    const rows = buildReconciliationRows(
      { ...NONE, quantityMismatch: ["999999"] },
      broker,
      local
    )

    expect(rows).toEqual([
      { kind: "quantityDiffers", ticker: "999999", localQuantity: null, brokerQuantity: null },
    ])
  })
})
