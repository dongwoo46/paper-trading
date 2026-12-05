import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, ShieldCheck, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp, type RegionState } from '@/lib/app-context'
import { APPROVAL_LABEL, CONN_LABEL, ENGINE_LABEL, ORDER_SOURCE_LABEL, ORDER_STATUS_LABEL, orderableLabel, tone, type Tone } from '@/shared/format'
import type { ApprovalStatus, CandidateStatus, ConnStatus, EngineState, Order, OrderStatus, PriceSource, Side, TradingMode } from '@/shared/data'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

/* ───────── 방향(tone) 표시: 상승=빨강, 하락=파랑 토큰 ───────── */

export const toneText: Record<Tone, string> = { up: 'text-up', down: 'text-down', flat: 'text-muted-foreground' }
export const toneBg: Record<Tone, string> = { up: 'bg-up', down: 'bg-down', flat: 'bg-muted-foreground' }

export function ToneText({ value, className, children }: { value: number; className?: string; children: ReactNode }) {
  return <span className={cn('tabular-nums', toneText[tone(value)], className)}>{children}</span>
}

const sideStyle: Record<Side, string> = {
  BUY: 'border-up/30 bg-up/10 text-up',
  SELL: 'border-down/30 bg-down/10 text-down',
}
export function SideBadge({ side }: { side: Side }) {
  return (
    <Badge variant="outline" className={cn('font-medium', sideStyle[side])}>
      {side === 'BUY' ? '매수' : '매도'}
    </Badge>
  )
}

export function ModeBadge({ mode }: { mode: TradingMode }) {
  return mode === 'LOCAL' ? <Badge variant="secondary">LOCAL</Badge> : <Badge>KIS_PAPER</Badge>
}

export function SourceBadge({ source }: { source: PriceSource }) {
  return <Badge variant={source === 'KIS_WS' ? 'default' : source === 'KIS_REST' ? 'secondary' : 'outline'}>{source}</Badge>
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const style: Record<OrderStatus, string> = {
    PENDING: '',
    PARTIAL: 'border-warn/50 bg-warn/15 text-foreground',
    FILLED: 'border-chart-4/40 bg-chart-4/10 text-foreground',
    CANCELLED: 'text-muted-foreground',
    REJECTED: 'border-destructive/40 bg-destructive/10 text-destructive',
  }
  return (
    <Badge variant="outline" className={style[status]}>
      {ORDER_STATUS_LABEL[status]}
    </Badge>
  )
}

/* ───────── v2: 전략·승인·출처·연결 상태 ───────── */

const approvalStyle: Record<string, string> = {
  CANDIDATE: 'text-muted-foreground',
  VALIDATING: 'border-warn/50 bg-warn/15 text-foreground',
  PENDING_APPROVAL: 'border-chart-5/50 bg-chart-5/10 text-foreground',
  OPERATING: 'border-chart-4/50 bg-chart-4/15 text-foreground',
  INACTIVE: 'text-muted-foreground line-through',
  REJECTED: 'border-destructive/40 bg-destructive/10 text-destructive',
}
export function ApprovalBadge({ status }: { status: ApprovalStatus | CandidateStatus }) {
  return (
    <Badge variant="outline" className={approvalStyle[status]}>
      {APPROVAL_LABEL[status]}
    </Badge>
  )
}

const engineStyle: Record<EngineState, string> = {
  RUNNING: 'border-chart-4/50 bg-chart-4/15 text-foreground',
  PAUSED: 'border-warn/50 bg-warn/15 text-foreground',
  STOPPED: 'text-muted-foreground',
  NOT_DEPLOYED: 'border-dashed text-muted-foreground',
}
export function EngineBadge({ state }: { state: EngineState }) {
  return (
    <Badge variant="outline" className={engineStyle[state]}>
      {ENGINE_LABEL[state]}
    </Badge>
  )
}

/** 운영중 + 실행 중일 때만 «주문 가능». 그 외 «주문 불가» (사유는 title) */
export function OrderableBadge({ approval, engine }: { approval: string; engine: string }) {
  const full = orderableLabel(approval, engine)
  const ok = full === '주문 가능'
  return (
    <Badge variant={ok ? 'default' : 'outline'} title={full} className={ok ? '' : 'border-destructive/40 text-destructive'}>
      {ok ? '주문 가능' : '주문 불가'}
    </Badge>
  )
}

/** 주문 출처: 수동 / 전략 자동 (전략 자동이면 전략명은 별도 열 또는 옆에 표기) */
export function OriginBadge({ order }: { order: Pick<Order, 'source'> }) {
  const auto = order.source === 'STRATEGY'
  return (
    <Badge variant={auto ? 'default' : 'outline'} className="whitespace-nowrap">
      {ORDER_SOURCE_LABEL[auto ? 'STRATEGY' : 'MANUAL']}
    </Badge>
  )
}

export function ConnBadge({ status }: { status: ConnStatus }) {
  const style: Record<ConnStatus, string> = {
    CONNECTED: 'border-chart-4/50 bg-chart-4/15 text-foreground',
    DEGRADED: 'border-warn/50 bg-warn/15 text-foreground',
    DISCONNECTED: 'border-destructive/40 bg-destructive/10 text-destructive',
  }
  return (
    <Badge variant="outline" className={style[status]}>
      {CONN_LABEL[status]}
    </Badge>
  )
}
export function ConnDot({ status, className }: { status: ConnStatus; className?: string }) {
  const bg: Record<ConnStatus, string> = { CONNECTED: 'bg-chart-4', DEGRADED: 'bg-warn', DISCONNECTED: 'bg-destructive' }
  return <span title={CONN_LABEL[status]} className={cn('inline-block size-2 rounded-full', bg[status], className)} />
}

/** AI·승인 원칙 안내 줄(필수 문구) */
export function AiNotice({ text = 'AI는 주문을 직접 실행하지 않습니다. 승인된 전략만 운영됩니다.' }: { text?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium">
      <ShieldCheck className="size-4 shrink-0" />
      {text}
    </div>
  )
}

/* ───────── 지수 값(x100 정수) ───────── */

export function formatIndexValue(scaled: number, scale = 100): string {
  const abs = Math.abs(scaled)
  const int = Math.floor(abs / scale)
  const frac = String(abs % scale).padStart(2, '0')
  return `${scaled < 0 ? '-' : ''}${int.toLocaleString('en-US')}.${frac}`
}

/* ───────── 영역(Region): 제목 유지 + 본문 4상태 ───────── */

interface RegionProps {
  title: ReactNode
  hint?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
  /** 빈 상태 문구. 없으면 빈 상태가 없는 영역 */
  emptyText?: string
  emptyAction?: ReactNode
  loadingKind?: 'rows' | 'block'
  /** 에러 시 영역 전체 대신 경고 줄만 띄우고 본문은 그대로(부분 경고) */
  partialError?: string
  stateOverride?: RegionState
}

export function Region({ title, hint, actions, children, className, contentClassName, emptyText, emptyAction, loadingKind = 'block', partialError, stateOverride }: RegionProps) {
  const { regionState, setRegionState } = useApp()
  const raw = stateOverride ?? regionState
  const state = raw === 'empty' && emptyText === undefined ? 'ready' : raw

  let body: ReactNode = children
  if (state === 'loading') {
    body =
      loadingKind === 'rows' ? (
        <div className="grid gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : (
        <Skeleton className="h-40 w-full" />
      )
  } else if (state === 'empty') {
    body = (
      <div className="flex min-h-28 flex-col items-center justify-center gap-3 text-muted-foreground">
        <p>{emptyText}</p>
        {emptyAction}
      </div>
    )
  } else if (state === 'error') {
    body = (
      <div className="grid gap-3">
        <Alert variant={partialError ? 'default' : 'destructive'} className={partialError ? 'border-warn/50 bg-warn/10' : undefined}>
          <TriangleAlert />
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{partialError ?? '데이터를 불러오지 못했습니다.'}</span>
            {!partialError && (
              <Button size="xs" variant="outline" onClick={() => setRegionState('ready')}>
                다시 시도
              </Button>
            )}
          </AlertDescription>
        </Alert>
        <div className={partialError ? undefined : 'pointer-events-none opacity-50'}>{children}</div>
      </div>
    )
  }

  return (
    <Card size="sm" className={cn('gap-0 py-0', className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-baseline gap-2">
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
        {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      </CardHeader>
      <CardContent className={cn('p-3', contentClassName)}>{body}</CardContent>
    </Card>
  )
}

/* ───────── KPI 카드 ───────── */

export function KpiCard({ label, value, sub, valueTone, subTone, onClick, className }: { label: string; value: ReactNode; sub?: ReactNode; valueTone?: number; subTone?: number; onClick?: () => void; className?: string }) {
  const { regionState } = useApp()
  const Wrapper = onClick ? 'button' : 'div'
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('flex flex-col gap-1 rounded-lg border bg-card p-3 text-left', onClick && 'cursor-pointer transition-colors hover:bg-muted/50', className)}
    >
      <span className="flex items-center justify-between text-xs text-muted-foreground">
        {label}
        {onClick && <ChevronRight className="size-3" />}
      </span>
      {regionState === 'loading' ? (
        <Skeleton className="h-6 w-24" />
      ) : (
        <span className={cn('text-lg font-semibold tabular-nums leading-tight', valueTone !== undefined && toneText[tone(valueTone)])}>{value}</span>
      )}
      {sub !== undefined && regionState !== 'loading' && <span className={cn('text-xs tabular-nums', subTone !== undefined ? toneText[tone(subTone)] : 'text-muted-foreground')}>{sub}</span>}
    </Wrapper>
  )
}

/* ───────── 가로 막대(토큰 색) ───────── */

export function MiniBar({ percent, barClass = 'bg-primary', className }: { percent: number; barClass?: string; className?: string }) {
  const w = Math.max(0, Math.min(100, percent))
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}>
      <div className={cn('h-full rounded-full', barClass)} style={{ width: `${w}%` }} />
    </div>
  )
}

/** 52주 고저 내 현재가 위치 막대 */
export function RangeBar({ low, high, value }: { low: number; high: number; value: number }) {
  const p = high === low ? 0 : ((value - low) / (high - low)) * 100
  return (
    <div className="relative h-1.5 w-full rounded-full bg-muted">
      <div className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary" style={{ left: `${Math.max(0, Math.min(100, p))}%` }} />
    </div>
  )
}

/* ───────── DataTable (shadcn data-table 패턴: 열 정의 + 정렬 + 선택/펼침 + 페이지) ───────── */

export interface Column<T> {
  key: string
  header: ReactNode
  align?: 'left' | 'right' | 'center'
  cell: (row: T) => ReactNode
  sort?: (a: T, b: T) => number
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  defaultSort?: { key: string; dir: 'asc' | 'desc' }
  selectedKey?: string | null
  onRowClick?: (row: T) => void
  renderExpanded?: (row: T) => ReactNode
  footer?: ReactNode
  pageSize?: number
  totalLabel?: string
  rowDisabled?: (row: T) => boolean
}

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' }

export function DataTable<T>({ columns, rows, rowKey, defaultSort, selectedKey, onRowClick, renderExpanded, footer, pageSize, totalLabel, rowDisabled }: DataTableProps<T>) {
  const [sort, setSort] = useState(defaultSort ?? null)
  const [page, setPage] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key)
    if (!sort || !col?.sort) return rows
    const out = [...rows].sort(col.sort)
    return sort.dir === 'desc' ? out.reverse() : out
  }, [rows, columns, sort])

  const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1
  const cur = Math.min(page, pages - 1)
  const view = pageSize ? sorted.slice(cur * pageSize, cur * pageSize + pageSize) : sorted

  const toggleSort = (key: string) => setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }))
  const clickable = !!onRowClick || !!renderExpanded

  return (
    <div className="grid gap-2">
      <Table className="text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:h-8 [&_th]:px-2 [&_th]:text-xs">
        <TableHeader className="bg-muted/40">
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c.key} className={cn(alignClass[c.align ?? 'left'], 'whitespace-nowrap')}>
                {c.sort ? (
                  <button type="button" onClick={() => toggleSort(c.key)} className={cn('inline-flex items-center gap-1 hover:text-foreground', sort?.key === c.key && 'text-foreground')}>
                    {c.header}
                    {sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                  </button>
                ) : (
                  c.header
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {view.map((r) => {
            const k = rowKey(r)
            const open = expanded === k
            return (
              <FragmentRow key={k}>
                <TableRow
                  data-state={selectedKey === k ? 'selected' : undefined}
                  className={cn(clickable && 'cursor-pointer', rowDisabled?.(r) && 'pointer-events-none opacity-50')}
                  onClick={() => {
                    onRowClick?.(r)
                    if (renderExpanded) setExpanded(open ? null : k)
                  }}
                >
                  {columns.map((c) => (
                    <TableCell key={c.key} className={cn(alignClass[c.align ?? 'left'], 'whitespace-nowrap', c.align === 'right' && 'tabular-nums', c.className)}>
                      {c.cell(r)}
                    </TableCell>
                  ))}
                </TableRow>
                {open && renderExpanded && (
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableCell colSpan={columns.length} className="whitespace-normal">
                      {renderExpanded(r)}
                    </TableCell>
                  </TableRow>
                )}
              </FragmentRow>
            )
          })}
        </TableBody>
        {footer && <tfoot className="border-t bg-muted/50 font-medium [&_td]:px-2 [&_td]:py-1.5">{footer}</tfoot>}
      </Table>
      {pageSize && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{totalLabel ?? `총 ${sorted.length.toLocaleString()}건`}</span>
          <div className="flex items-center gap-1">
            <Button size="xs" variant="outline" disabled={cur === 0} onClick={() => setPage(cur - 1)}>
              이전
            </Button>
            {Array.from({ length: pages }, (_, i) => i)
              .filter((i) => Math.abs(i - cur) <= 2 || i === 0 || i === pages - 1)
              .map((i) => (
                <Button key={i} size="xs" variant={i === cur ? 'default' : 'ghost'} onClick={() => setPage(i)}>
                  {i + 1}
                </Button>
              ))}
            <Button size="xs" variant="outline" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>
              다음
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function FragmentRow({ children }: { children: ReactNode }) {
  return <>{children}</>
}

/** 표 합계 행 셀 */
export const FooterCell = TableCell

export function PageGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid gap-3', className)}>{children}</div>
}
