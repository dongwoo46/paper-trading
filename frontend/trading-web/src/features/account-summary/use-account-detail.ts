import { useAccountQuery } from "@/features/selected-account/use-account-query"
import { fetchAccountDetail } from "@/shared/api/account-detail"
import { queryKeys } from "@/shared/api/query-keys"

/** 선택 계좌 상세(예수금·가용·홀드), 체결·주문 성공 때 무효화(키 앞부분 «account-detail») */
export const useAccountDetail = () => useAccountQuery(queryKeys.accountDetail, fetchAccountDetail)
