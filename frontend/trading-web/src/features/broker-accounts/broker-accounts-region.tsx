import { useQuery } from "@tanstack/react-query"
import { cn } from "cn"

import { fetchAccountCards, type AccountCard } from "@/shared/api/account-cards"
import { queryKeys } from "@/shared/api/query-keys"
import { DataRegion, staleSinceOf } from "@/shared/ui/data-region"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/shared/ui/table"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN } from "@/shared/ui/table-layout"

import { BROKER_ACCOUNT_COLUMNS } from "./broker-account-columns"
import { BrokerAccountRow } from "./broker-account-row"

const KIS_PAPER_MODE = "KIS_PAPER"

function BrokerAccountsTable({ cards }: { cards: readonly AccountCard[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {BROKER_ACCOUNT_COLUMNS.map((column, index) => (
            <TableHead key={column.label} className={cn(ALIGN_CLASS[column.align], index === 0 && STICKY_FIRST_COLUMN)}>
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {cards.map((card) => (
          <BrokerAccountRow key={card.id} card={card} />
        ))}
      </TableBody>
    </Table>
  )
}

/** 브로커 연동 C 연결 계좌(v3 §3-4·5): 로컬 KIS 모의 계좌마다 한 행, 계좌 카드 목록과 같은 Query 키라 요청을 공유, 잔고는 행의 «조회» 를 누를 때만 요청 */
export function BrokerAccountsRegion() {
  const query = useQuery({
    queryKey: queryKeys.accountCards,
    queryFn: ({ signal }) => fetchAccountCards(signal),
  })
  const cards = (query.data ?? []).filter((card) => card.tradingMode === KIS_PAPER_MODE)

  return (
    <DataRegion
      title="연결 계좌"
      status={query.status}
      isEmpty={query.status === "success" && cards.length === 0}
      emptyMessage="연결된 계좌가 없습니다"
      error={query.error}
      staleSince={staleSinceOf(query)}
      onRetry={() => void query.refetch()}
    >
      <BrokerAccountsTable cards={cards} />
    </DataRegion>
  )
}
