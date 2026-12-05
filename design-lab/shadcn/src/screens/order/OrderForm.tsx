import { useState } from 'react'
import { Minus, Plus, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { ACCOUNTS, estimateOrder, POSITIONS, tickSizeOf, type OrderCondition, type OrderType, type Side, type Stock } from '@/shared/data'
import { formatKRW, formatQty } from '@/shared/format'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Region } from '@/components/kit'

const CONDITIONS: OrderCondition[] = ['DAY', 'GTC', 'IOC', 'FOK']
const RATIOS = [10, 25, 50, 100]

interface Props {
  stock: Stock
  priceText: string
  setPriceText: (v: string) => void
  otype: OrderType
  setOtype: (t: OrderType) => void
}

export function OrderForm({ stock, priceText, setPriceText, otype, setOtype }: Props) {
  const { accountId, regionState } = useApp()
  const account = ACCOUNTS.find((a) => a.id === accountId)!
  const [side, setSide] = useState<Side>('BUY')
  const [cond, setCond] = useState<OrderCondition>('DAY')
  const [qtyText, setQtyText] = useState('')
  const [touched, setTouched] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const price = Number(priceText)
  const qty = Number(qtyText)
  const limit = otype === 'LIMIT'
  const est = estimateOrder({ accountId, code: stock.code, side, type: otype, price: limit && price > 0 ? price : null, qty: Number.isFinite(qty) ? qty : 0 })
  const held = POSITIONS.find((p) => p.accountId === accountId && p.code === stock.code)
  const maxQty = side === 'BUY' ? est.maxBuyQty : (held?.qty ?? 0)

  const qtyError = touched && !(Number.isInteger(qty) && qty >= 1) ? '수량은 1 이상이어야 합니다' : null
  const priceError = limit && touched ? (!(price > 0) ? '가격은 0보다 커야 합니다' : price % tickSizeOf(price) !== 0 ? `호가 단위(${tickSizeOf(price)}원)에 맞지 않습니다` : null) : null

  const step = (dir: 1 | -1) => {
    const base = price > 0 ? price : stock.price
    setPriceText(String(Math.max(tickSizeOf(base), base + dir * tickSizeOf(base))))
  }
  const submit = () => {
    setTouched(true)
    setServerError(null)
    if (!(qty >= 1) || priceError || (limit && !(price > 0))) return
    setConfirmOpen(true)
  }
  const confirm = () => {
    setConfirmOpen(false)
    setSubmitting(true)
    window.setTimeout(() => {
      setSubmitting(false)
      if (regionState === 'error') {
        setServerError('서버 오류: 주문을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.')
        return
      }
      toast.success(`${side === 'BUY' ? '매수' : '매도'} 주문이 접수되었습니다`, { description: `${stock.name} ${formatQty(qty)}` })
      setQtyText('')
      setTouched(false)
    }, 1200)
  }
  const reset = () => {
    setQtyText('')
    setPriceText(String(stock.price))
    setOtype('LIMIT')
    setCond('DAY')
    setTouched(false)
    setServerError(null)
  }

  const buy = side === 'BUY'
  return (
    <div className="grid gap-3">
      <Region title="주문" className={cn('border-t-2', buy ? 'border-t-up' : 'border-t-down')} contentClassName="grid gap-3">
        {serverError && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-1">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">주문 출처:</span>
            <Badge variant="outline">수동</Badge>
          </div>
          <p className="text-[11px] text-muted-foreground">이 폼에서 만든 주문은 항상 수동입니다. 전략 자동 주문은 폼에서 만들 수 없고 미체결·거래 내역에서만 보입니다.</p>
        </div>
        <ToggleGroup spacing={0} className="grid w-full grid-cols-2" value={[side]} onValueChange={(v) => v.length && setSide(v[0] as Side)}>
          <ToggleGroupItem value="BUY" className={cn('h-9 border data-[pressed]:bg-up data-[pressed]:text-white aria-pressed:bg-up aria-pressed:text-white')}>
            매수
          </ToggleGroupItem>
          <ToggleGroupItem value="SELL" className={cn('h-9 border data-[pressed]:bg-down data-[pressed]:text-white aria-pressed:bg-down aria-pressed:text-white')}>
            매도
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label>주문 유형</Label>
            <ToggleGroup variant="outline" size="sm" spacing={0} className="grid w-full grid-cols-2" value={[otype]} onValueChange={(v) => v.length && setOtype(v[0] as OrderType)}>
              <ToggleGroupItem value="MARKET">시장가</ToggleGroupItem>
              <ToggleGroupItem value="LIMIT">지정가</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="grid gap-1.5">
            <Label>주문 조건</Label>
            <ToggleGroup variant="outline" size="sm" spacing={0} className="grid w-full grid-cols-4" value={[cond]} onValueChange={(v) => v.length && setCond(v[0] as OrderCondition)}>
              {CONDITIONS.map((c) => (
                <ToggleGroupItem key={c} value={c}>
                  {c}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="price">가격</Label>
          <div className="flex gap-1">
            <Button type="button" size="icon" variant="outline" aria-label="1틱 감소" disabled={!limit} onClick={() => step(-1)}>
              <Minus />
            </Button>
            {limit ? (
              <Input id="price" inputMode="numeric" className="text-right tabular-nums" value={priceText} aria-invalid={!!priceError} onChange={(e) => setPriceText(e.target.value.replace(/[^0-9]/g, ''))} />
            ) : (
              <Input id="price" disabled value="시장가" className="text-right" readOnly />
            )}
            <Button type="button" size="icon" variant="outline" aria-label="1틱 증가" disabled={!limit} onClick={() => step(1)}>
              <Plus />
            </Button>
          </div>
          {priceError && <span className="text-xs text-destructive">{priceError}</span>}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="qty">수량</Label>
          <Input id="qty" inputMode="numeric" className="text-right tabular-nums" placeholder="0" value={qtyText} aria-invalid={!!qtyError} onChange={(e) => setQtyText(e.target.value.replace(/[^0-9]/g, ''))} />
          {qtyError && <span className="text-xs text-destructive">{qtyError}</span>}
          <div className="grid grid-cols-4 gap-1">
            {RATIOS.map((r) => (
              <Button key={r} type="button" size="xs" variant="outline" onClick={() => setQtyText(String(Math.floor((maxQty * r) / 100)))}>
                {r}%
              </Button>
            ))}
          </div>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-muted/50 p-3 text-xs tabular-nums">
          <dt className="text-muted-foreground">{buy ? '주문가능수량' : '보유수량'}</dt>
          <dd className="text-right">{formatQty(maxQty)}</dd>
          <dt className="text-muted-foreground">가용 예수금</dt>
          <dd className="text-right">{formatKRW(account.available)}</dd>
          <dt className="text-muted-foreground">예상 주문금액</dt>
          <dd className="text-right">{formatKRW(est.amount)}</dd>
          <dt className="text-muted-foreground">수수료</dt>
          <dd className="text-right">{formatKRW(est.fee)}</dd>
          {!buy && (
            <>
              <dt className="text-muted-foreground">거래세</dt>
              <dd className="text-right">{formatKRW(est.tax)}</dd>
            </>
          )}
          <dt className="border-t pt-1.5 font-medium">총액</dt>
          <dd className="border-t pt-1.5 text-right text-sm font-semibold">{formatKRW(est.total)}</dd>
        </dl>

        <div className="flex items-center gap-2">
          <Button className={cn('flex-1 text-white', buy ? 'bg-up hover:bg-up/90' : 'bg-down hover:bg-down/90')} disabled={submitting} onClick={submit}>
            {submitting ? '제출 중...' : buy ? '매수 주문' : '매도 주문'}
          </Button>
          {est.warnings.length > 0 && <span className="text-xs text-warn">경고 {est.warnings.length}건</span>}
          <Button variant="outline" disabled={submitting} onClick={reset}>
            초기화
          </Button>
        </div>
      </Region>

      <Region title="리스크 경고">
        {est.warnings.length === 0 ? (
          <p className="text-xs text-muted-foreground">검사 통과</p>
        ) : (
          <ul className="grid gap-1.5">
            {est.warnings.map((w) => (
              <li key={w} className="flex items-start gap-2 text-xs">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warn" />
                {w}
              </li>
            ))}
          </ul>
        )}
      </Region>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>주문 확인</DialogTitle>
            <DialogDescription>아래 내용으로 주문을 제출합니다.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
            <dt className="text-muted-foreground">종목</dt>
            <dd className="text-right">{stock.name} ({stock.code})</dd>
            <dt className="text-muted-foreground">방향</dt>
            <dd className={cn('text-right font-medium', buy ? 'text-up' : 'text-down')}>{buy ? '매수' : '매도'}</dd>
            <dt className="text-muted-foreground">유형 / 조건</dt>
            <dd className="text-right">{limit ? '지정가' : '시장가'} / {cond}</dd>
            <dt className="text-muted-foreground">수량</dt>
            <dd className="text-right tabular-nums">{formatQty(qty)}</dd>
            <dt className="text-muted-foreground">가격</dt>
            <dd className="text-right tabular-nums">{limit ? formatKRW(price) : '시장가'}</dd>
            <dt className="font-medium">총액</dt>
            <dd className="text-right font-semibold tabular-nums">{formatKRW(est.total)}</dd>
          </dl>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              취소
            </Button>
            <Button onClick={confirm}>확인</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

