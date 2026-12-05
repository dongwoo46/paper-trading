import { ALIGN_CLASS } from "@/shared/ui/table-layout"

type Column = { label: string; align: keyof typeof ALIGN_CLASS }

/** v3 §3-4 열 순서·정렬(브로커·계좌 구분·원장 연결 가운데, 금액·개수 오른쪽, 문자·시각 왼쪽), 끝에 행 작업 열 */
export const BROKER_ACCOUNT_COLUMNS: readonly Column[] = [
  { label: "브로커", align: "center" },
  { label: "계좌번호", align: "left" },
  { label: "계좌 구분", align: "center" },
  { label: "예수금", align: "right" },
  { label: "평가금액", align: "right" },
  { label: "보유 종목 수", align: "right" },
  { label: "조회 시각", align: "left" },
  { label: "원장 연결", align: "center" },
  { label: "작업", align: "left" },
]
