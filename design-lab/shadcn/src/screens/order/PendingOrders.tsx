import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useApp } from '@/lib/app-context'
import { ORDERS, type Order } from '@/shared/data'
import { formatDateTime, formatKRW, formatQty } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DataTable, OriginBadge, Region, SideBadge, StatusBadge, type Column } from '@/components/kit'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

interface Edit {
  limitPrice: number | null
  qty: number
}

function ModifyPopover({ order, disabled, onApply }: { order: Order; disabled: boolean; onApply: (e: Edit) => void }) {
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState(String(order.limitPrice ?? ''))
  const [qty, setQty] = useState(String(order.qty))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="xs" variant="outline" disabled={disabled} onClick={(e) => e.stopPropagation()} />}>정정</PopoverTrigger>
      <PopoverContent className="w-56" align="end">
        <div className="grid gap-2" onClick={(e) => e.stopPropagation()}>
          <div className="grid gap-1">
            <Label htmlFor={`mp-${order.id}`}>가격</Label>
            <Input id={`mp-${order.id}`} className="text-right tabular-nums" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`mq-${order.id}`}>수량</Label>
            <Input id={`mq-${order.id}`} className="text-right tabular-nums" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ''))} />
          </div>
          <Button
            size="sm"
            disabled={!(Number(qty) > order.filledQty)}
            onClick={() => {
              onApply({ limitPrice: price === '' ? null : Number(price), qty: Number(qty) })
              setOpen(false)
            }}
          >
            정정 확인
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function PendingOrders() {
  const { accountId } = useApp()
  const [removed, setRemoved] = useState<string[]>([])
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [origin, setOrigin] = useState<'ALL' | 'MANUAL' | 'STRATEGY'>('ALL')

  const rows = useMemo(
    () =>
      ORDERS.filter((o) => o.accountId === accountId && (o.status === 'PENDING' || o.status === 'PARTIAL') && !removed.includes(o.id) && (origin === 'ALL' || (o.source ?? 'MANUAL') === origin)).map((o) => ({
        ...o,
        ...(edits[o.id] ?? {}),
      })),
    [accountId, removed, edits, origin],
  )

  const doCancel = () => {
    const target = cancelTarget
    if (!target) return
    setCancelTarget(null)
    setCancelling(target.id)
    window.setTimeout(() => {
      setRemoved((r) => [...r, target.id])
      setCancelling(null)
      toast.success('주문이 취소되었습니다', { description: target.id })
    }, 1000)
  }

  const columns: Column<Order>[] = [
    { key: 'id', header: '주문번호', cell: (o) => o.id },
    { key: 'name', header: '종목', cell: (o) => o.name, sort: (a, b) => a.name.localeCompare(b.name) },
    { key: 'side', header: '구분', align: 'center', cell: (o) => <SideBadge side={o.side} /> },
    { key: 'origin', header: '출처', align: 'center', cell: (o) => <OriginBadge order={o} /> },
    { key: 'strategy', header: '전략명', cell: (o) => (o.source === 'STRATEGY' ? (o.strategyName ?? '-') : '-') },
    { key: 'type', header: '유형/조건', align: 'center', cell: (o) => <Badge variant="outline">{o.type === 'LIMIT' ? '지정가' : '시장가'} · {o.condition}</Badge> },
    { key: 'qty', header: '수량', align: 'right', cell: (o) => formatQty(o.qty) },
    { key: 'filled', header: '체결수량', align: 'right', cell: (o) => formatQty(o.filledQty) },
    { key: 'limit', header: '지정가', align: 'right', cell: (o) => (o.limitPrice === null ? '-' : formatKRW(o.limitPrice)) },
    { key: 'status', header: '상태', align: 'center', cell: (o) => <StatusBadge status={o.status} />, sort: (a, b) => a.status.localeCompare(b.status) },
    { key: 'at', header: '주문시각', cell: (o) => formatDateTime(o.createdAt), sort: (a, b) => (a.createdAt < b.createdAt ? -1 : 1) },
    {
      key: 'act',
      header: '작업',
      align: 'center',
      cell: (o) => (
        <span className="inline-flex gap-1">
          <ModifyPopover order={o} disabled={cancelling === o.id} onApply={(e) => { setEdits((s) => ({ ...s, [o.id]: e })); toast.success('주문이 정정되었습니다', { description: o.id }) }} />
          <Button size="xs" variant="outline" disabled={cancelling === o.id} onClick={(e) => { e.stopPropagation(); setCancelTarget(o) }}>
            {cancelling === o.id ? '취소 중' : '취소'}
          </Button>
        </span>
      ),
    },
  ]

  return (
    <Region
      title="미체결"
      hint={`미체결 ${rows.length}건 · 5초 자동 갱신`}
      emptyText="미체결 주문이 없습니다"
      loadingKind="rows"
      actions={
        <ToggleGroup variant="outline" size="sm" spacing={0} value={[origin]} onValueChange={(v) => v.length && setOrigin(v[0] as typeof origin)}>
          <ToggleGroupItem value="ALL">전체</ToggleGroupItem>
          <ToggleGroupItem value="MANUAL">수동</ToggleGroupItem>
          <ToggleGroupItem value="STRATEGY">전략 자동</ToggleGroupItem>
        </ToggleGroup>
      }
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">미체결 주문이 없습니다</p>
      ) : (
        <DataTable columns={columns} rows={rows} rowKey={(o) => o.id} defaultSort={{ key: 'at', dir: 'desc' }} rowDisabled={(o) => cancelling === o.id} />
      )}
      <Dialog open={cancelTarget !== null} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>주문 취소 확인</DialogTitle>
            <DialogDescription>
              {cancelTarget?.name} {cancelTarget ? formatQty(cancelTarget.qty - cancelTarget.filledQty) : ''} 잔량 주문({cancelTarget?.id})을 취소합니다.
              {cancelTarget?.source === 'STRATEGY' && <span className="mt-1 block font-medium text-foreground">전략이 같은 signal로 다시 주문할 수 있습니다.</span>}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              닫기
            </Button>
            <Button variant="destructive" onClick={doCancel}>
              주문 취소
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Region>
  )
}
