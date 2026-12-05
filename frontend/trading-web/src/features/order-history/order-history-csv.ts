import type { Order } from "@/shared/api/orders"
import { toCsv, type CsvColumn } from "@/shared/lib/csv"
import type { ColumnAlign } from "@/shared/ui/table-layout"

type HistoryColumn = CsvColumn & { align: ColumnAlign }

/** 표 열 머리와 CSV 열 머리의 단일 출처(v2 §6-3 에서 1단계에 없는 출처·전략명·사유·메모 열을 뺌), RULE-08 정렬 */
export const ORDER_HISTORY_COLUMNS: readonly HistoryColumn[] = [
  { header: "주문번호", align: "left", kind: "number" },
  { header: "주문시각", align: "left", kind: "text" },
  { header: "종목", align: "left", kind: "text" },
  { header: "구분", align: "center", kind: "text" },
  { header: "유형", align: "center", kind: "text" },
  { header: "조건", align: "center", kind: "text" },
  { header: "주문수량", align: "right", kind: "number" },
  { header: "체결수량", align: "right", kind: "number" },
  { header: "지정가", align: "right", kind: "number" },
  { header: "평균체결가", align: "right", kind: "number" },
  { header: "수수료", align: "right", kind: "number" },
  { header: "상태", align: "center", kind: "text" },
]

/** CSV 한 행: 디코더가 넘긴 문자열 그대로(값이 없으면 빈 칸), 열 순서는 ORDER_HISTORY_COLUMNS */
const csvRow = (order: Order): string[] => [
  String(order.orderId),
  order.createdAt,
  order.ticker,
  order.orderSide,
  order.orderType,
  order.orderCondition,
  order.quantity,
  order.filledQuantity,
  order.limitPrice ?? "",
  order.avgFilledPrice ?? "",
  order.fee,
  order.orderStatus,
]

/** 내려받기 본문(AS-08): 받은 값 가공·반올림 없음, 화면 페이지가 아니라 필터에 걸린 전체 행 */
export const buildOrderHistoryCsv = (orders: readonly Order[]): string =>
  toCsv(ORDER_HISTORY_COLUMNS, orders.map(csvRow))
