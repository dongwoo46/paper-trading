import { Link } from "react-router"
import { cn } from "cn"

import { useReconciliation } from "@/features/reconciliation/use-reconciliation"
import { useSelectedAccount } from "@/features/selected-account/selected-account-provider"
import type { AccountCard } from "@/shared/api/account-cards"
import type { KisBalance } from "@/shared/api/kis-balance"
import { formatLocalDateTime } from "@/shared/lib/datetime"
import { maskAccountNumber } from "@/shared/lib/mask"
import { formatAmount } from "@/shared/lib/money"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { ErrorNotice } from "@/shared/ui/error-notice"
import { TableCell, TableRow } from "@/shared/ui/table"
import { ALIGN_CLASS, STICKY_FIRST_COLUMN } from "@/shared/ui/table-layout"

import { BROKER_ACCOUNT_COLUMNS } from "./broker-account-columns"

const STALE_NOTICE = "조회 뒤 체결 발생, 다시 조회 필요"

// 대사 E 와 같은 hook(같은 Query 키), 누를 때만 조회하고 자동 갱신·재시도 없음(RISK-08)
function useBalanceLookup(accountId: number) {
  const { query, balance, run, hasExecutionSinceRun } = useReconciliation(accountId)
  return {
    balance,
    hasExecutionSinceRun,
    isRunning: query.isFetching,
    hasFailed: !query.isFetching && query.isError,
    error: query.error,
    run,
  }
}

function lookupLabel(isRunning: boolean, hasBalance: boolean): string {
  if (isRunning) return "조회 중"
  return hasBalance ? "다시 조회" : "조회"
}

type BalanceCellsProps = { balance: KisBalance | undefined; currency: string }

/** 잔고 네 칸, 서버 문자열 그대로(산술 없음)이고 «조회» 전까지 «-» */
function BalanceCells({ balance, currency }: BalanceCellsProps) {
  return (
    <>
      <TableCell className={ALIGN_CLASS.right}>{formatAmount(balance?.cashBalance, currency)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{formatAmount(balance?.marketValue, currency)}</TableCell>
      <TableCell className={ALIGN_CLASS.right}>{balance === undefined ? "-" : balance.positions.length}</TableCell>
      <TableCell className={ALIGN_CLASS.left}>{formatLocalDateTime(balance?.asOf)}</TableCell>
    </>
  )
}

type ActionCellProps = {
  card: AccountCard
  label: string
  isRunning: boolean
  hasFailed: boolean
  onRun: () => void
}

function ActionCell({ card, label, isRunning, hasFailed, onRun }: ActionCellProps) {
  const { selectAccount } = useSelectedAccount()
  return (
    <TableCell className={ALIGN_CLASS.left}>
      <div className="flex flex-wrap items-center gap-2">
        {hasFailed && <Badge variant="destructive">조회 실패</Badge>}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRunning}
          aria-label={`${card.accountName} ${label}`}
          onClick={onRun}
        >
          {isRunning ? "조회 중…" : label}
        </Button>
        <Link
          to="/accounts"
          aria-label={`${card.accountName} 계좌·포지션에서 보기`}
          className="text-sm underline-offset-4 hover:underline"
          onClick={() => selectAccount(card.id)}
        >
          계좌·포지션에서 보기
        </Link>
      </div>
    </TableCell>
  )
}

/** 연결 계좌 한 행 */
export function BrokerAccountRow({ card }: { card: AccountCard }) {
  const { balance, hasExecutionSinceRun, isRunning, hasFailed, error, run } = useBalanceLookup(card.id)
  const label = lookupLabel(isRunning, balance !== undefined)

  return (
    <>
      <TableRow>
        <TableCell className={cn(ALIGN_CLASS.center, STICKY_FIRST_COLUMN)}>
          <Badge variant="secondary">KIS</Badge>
        </TableCell>
        <TableCell className={ALIGN_CLASS.left}>{maskAccountNumber(card.externalAccountId)}</TableCell>
        <TableCell className={ALIGN_CLASS.center}>모의</TableCell>
        <BalanceCells balance={balance} currency={card.baseCurrency} />
        <TableCell className={ALIGN_CLASS.center}>{card.accountName}</TableCell>
        <ActionCell card={card} label={label} isRunning={isRunning} hasFailed={hasFailed} onRun={run} />
      </TableRow>
      {hasFailed && (
        <TableRow>
          <TableCell colSpan={BROKER_ACCOUNT_COLUMNS.length}>
            <ErrorNotice error={error} onRetry={run} />
          </TableCell>
        </TableRow>
      )}
      {hasExecutionSinceRun && (
        <TableRow>
          <TableCell colSpan={BROKER_ACCOUNT_COLUMNS.length}>
            <p role="status" className="text-sm font-medium">
              {STALE_NOTICE}
            </p>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
