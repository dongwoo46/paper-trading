import { useQuery } from "@tanstack/react-query"

import { useSelectedAccount } from "@/features/selected-account/selected-account-provider"
import { TRADING_MODE_LABEL } from "@/features/selected-account/trading-mode-label"
import { fetchAccountCards, type AccountCard } from "@/shared/api/account-cards"
import { isSelectableMode } from "@/shared/api/accounts"
import { queryKeys } from "@/shared/api/query-keys"
import { maskAccountNumber } from "@/shared/lib/mask"
import { formatAmount } from "@/shared/lib/money"
import { Badge } from "@/shared/ui/badge"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"
import { KpiItem } from "@/shared/ui/kpi-item"

import { MODE_DESCRIPTION } from "./mode-description"

// 백엔드 AccountType.kt, 모르는 새 값은 서버 값 그대로 보임
const ACCOUNT_TYPE_LABEL: Record<string, string> = { STOCK: "주식", CRYPTO: "암호화폐" }

function CardBadges({ card }: { card: AccountCard }) {
  const mode = card.tradingMode
  const supported = isSelectableMode(mode)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-medium">{card.accountName}</span>
      <Badge variant="secondary">{supported ? TRADING_MODE_LABEL[mode] : mode}</Badge>
      <Badge variant="outline">{ACCOUNT_TYPE_LABEL[card.accountType] ?? card.accountType}</Badge>
      <Badge variant={card.isActive ? "outline" : "destructive"}>{card.isActive ? "활성" : "비활성"}</Badge>
      {!supported && <Badge variant="destructive">지원 안 함</Badge>}
    </div>
  )
}

type AccountCardItemProps = { card: AccountCard; isSelected: boolean }

function AccountCardItem({ card, isSelected }: AccountCardItemProps) {
  const { baseCurrency: currency } = card

  return (
    <li>
      <article
        aria-label={card.accountName}
        aria-current={isSelected ? "true" : undefined}
        className={`flex flex-col gap-3 rounded-lg border p-4 ${isSelected ? "border-primary ring-1 ring-primary" : ""}`}
      >
        <CardBadges card={card} />
        {isSelectableMode(card.tradingMode) && (
          <p className="text-sm text-muted-foreground">{MODE_DESCRIPTION[card.tradingMode]}</p>
        )}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <KpiItem label="예수금" value={formatAmount(card.deposit, currency)} />
          <KpiItem label="가용 예수금" value={formatAmount(card.availableDeposit, currency)} />
          <KpiItem label="계좌번호" value={maskAccountNumber(card.externalAccountId)} />
        </div>
      </article>
    </li>
  )
}

/** 계좌 카드 영역(v3 §5-1·v2 §3-1): 계좌당 1장, 선택 계좌 강조(상단 계좌 선택과 동기), 지원하지 않는 모드는 «지원 안 함»(AS-06). 값은 서버 값 그대로 */
export function AccountCardsRegion() {
  const { selectedAccountId } = useSelectedAccount()
  const query = useQuery({
    queryKey: queryKeys.accountCards,
    queryFn: ({ signal }) => fetchAccountCards(signal),
  })

  return (
    <DataRegion
      title="계좌 카드"
      status={query.status}
      isEmpty={query.data?.length === 0}
      emptyMessage="등록된 계좌가 없습니다"
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
    >
      <ul className="flex flex-col gap-3">
        {query.data?.map((card) => (
          <AccountCardItem key={card.id} card={card} isSelected={card.id === selectedAccountId} />
        ))}
      </ul>
    </DataRegion>
  )
}
