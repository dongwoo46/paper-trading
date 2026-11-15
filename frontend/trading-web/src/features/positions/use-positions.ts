import { useAccountQuery } from "@/features/selected-account/use-account-query"
import { fetchPositions } from "@/shared/api/positions"
import { queryKeys } from "@/shared/api/query-keys"

/** 선택 계좌의 포지션, 체결 SSE 수신 때 무효화(키 앞부분 «positions») */
export const usePositions = () => useAccountQuery(queryKeys.positions, fetchPositions)
