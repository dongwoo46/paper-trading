import { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FIXED_NOW, SIGNAL_LOGS, STRATEGIES, type SignalLog } from '@/shared/data'
import { formatDateTime, formatKRW, formatMs, formatQty, ORDER_STATUS_LABEL, VALIDATION_LABEL } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DataTable, Region, SideBadge, type Column } from '@/components/kit'
import { StockCombobox } from '@/components/stock-combobox'

const validationItems = [{ value: 'ALL', label: '검증: 전체' }, ...Object.entries(VALIDATION_LABEL).map(([value, label]) => ({ value, label }))]
const TODAY = FIXED_NOW.slice(0, 10)
const WEEK_AGO = '2026-11-06'
const STEPS = ['signal', 'Spring 검증(주문 가능·리스크·중복)', '모의 주문 생성', '포트폴리오 반영']

function validationStyle(v: SignalLog['validation']) {
  return v === 'PASSED' ? 'border-chart-4/50 bg-chart-4/15' : v === 'REJECTED_RISK' ? 'border-warn/50 bg-warn/15' : 'border-destructive/40 bg-destructive/10 text-destructive'
}

function Pipeline({ log }: { log: SignalLog }) {
  const passed = log.validation === 'PASSED'
  const reflected = passed && (log.orderStatus === 'FILLED' || log.orderStatus === 'PARTIAL')
  const done = passed ? (reflected ? 4 : 3) : 1
  return (
    <div className="grid gap-2 text-xs">
      <ol className="flex flex-wrap items-center gap-2">
        {STEPS.map((label, i) => {
          const filled = i < done
          const blocked = !passed && i === 1
          return (
            <li key={label} className={cn('flex items-center gap-1.5 rounded-md border px-2 py-1', filled && 'border-chart-4/50 bg-chart-4/15', blocked && 'border-destructive/40 bg-destructive/10 text-destructive', !filled && !blocked && 'text-muted-foreground')}>
              {filled ? <Check className="size-3" /> : blocked ? <X className="size-3" /> : <span className="size-3" />}
              {i + 1}. {label}
            </li>
          )
        })}
      </ol>
      {!passed && <span className="text-destructive">차단 사유: {log.rejectReason ?? VALIDATION_LABEL[log.validation]}</span>}
    </div>
  )
}

export function SignalLogPanel({ strategyId }: { strategyId: string | null }) {
  const [validation, setValidation] = useState('ALL')
  const [strategy, setStrategy] = useState('ALL')
  const [code, setCode] = useState('')
  const [period, setPeriod] = useState<'today' | 'week'>('week')

  const rows = useMemo(
    () =>
      SIGNAL_LOGS.filter(
        (l) =>
          (strategyId === null || l.strategyId === strategyId) &&
          (validation === 'ALL' || l.validation === validation) &&
          (strategy === 'ALL' || l.strategyId === strategy) &&
          (code === '' || l.code === code) &&
          l.at.slice(0, 10) >= (period === 'today' ? TODAY : WEEK_AGO),
      ),
    [strategyId, validation, strategy, code, period],
  )
  const strategyItems = [{ value: 'ALL', label: '전략: 전체' }, ...STRATEGIES.map((s) => ({ value: s.id, label: s.name }))]

  const columns: Column<SignalLog>[] = [
    { key: 'at', header: '시각', cell: (l) => formatDateTime(l.at), sort: (a, b) => (a.at < b.at ? -1 : 1) },
    { key: 'strategy', header: '전략명', cell: (l) => l.strategyName },
    { key: 'name', header: '종목', cell: (l) => l.name },
    { key: 'side', header: '구분', align: 'center', cell: (l) => <SideBadge side={l.side} /> },
    { key: 'rule', header: '조건', cell: (l) => l.rule },
    { key: 'trigger', header: '기준가', align: 'right', cell: (l) => formatKRW(l.triggerPrice) },
    { key: 'qty', header: '수량', align: 'right', cell: (l) => formatQty(l.qty) },
    {
      key: 'validation',
      header: '검증 결과',
      align: 'center',
      cell: (l) => (
        <Badge variant="outline" className={validationStyle(l.validation)}>
          {VALIDATION_LABEL[l.validation]}
        </Badge>
      ),
    },
    { key: 'reason', header: '사유', cell: (l) => l.rejectReason ?? '-' },
    { key: 'order', header: '생성 주문', cell: (l) => (l.orderId ? `${l.orderId} · ${l.orderStatus ? ORDER_STATUS_LABEL[l.orderStatus] : ''}` : '-') },
    { key: 'latency', header: '지연', align: 'right', cell: (l) => formatMs(l.latencyMs), sort: (a, b) => a.latencyMs - b.latencyMs },
  ]

  return (
    <Region
      title="signal · 자동 주문 로그"
      hint={strategyId ? '선택 전략' : '전체 전략'}
      emptyText="signal이 없습니다"
      loadingKind="rows"
      actions={
        <>
          <Select items={validationItems} value={validation} onValueChange={(v) => v && setValidation(v)}>
            <SelectTrigger size="sm" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {validationItems.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select items={strategyItems} value={strategy} onValueChange={(v) => v && setStrategy(v)}>
            <SelectTrigger size="sm" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {strategyItems.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <StockCombobox value={code} onChange={setCode} allLabel="전체 종목" className="w-40" />
          <ToggleGroup variant="outline" size="sm" spacing={0} value={[period]} onValueChange={(v) => v.length && setPeriod(v[0] as typeof period)}>
            <ToggleGroupItem value="today">오늘</ToggleGroupItem>
            <ToggleGroupItem value="week">1주</ToggleGroupItem>
          </ToggleGroup>
        </>
      }
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">signal이 없습니다</p>
      ) : (
        <DataTable columns={columns} rows={rows} rowKey={(l) => l.id} pageSize={15} defaultSort={{ key: 'at', dir: 'desc' }} renderExpanded={(l) => <Pipeline log={l} />} />
      )}
    </Region>
  )
}
