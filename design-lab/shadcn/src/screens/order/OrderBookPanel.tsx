import { cn } from '@/lib/utils'
import type { BookLevel, OrderBook, Side, Stock, Tick } from '@/shared/data'
import { formatInt, formatKRW, formatQty } from '@/shared/format'
import { Region, SideBadge, ToneText } from '@/components/kit'

function Level({ level, max, side, onPick }: { level: BookLevel; max: number; side: Side; onPick: (price: number) => void }) {
  const ask = side === 'SELL'
  return (
    <button type="button" onClick={() => onPick(level.price)} className="relative grid w-full grid-cols-[2.5rem_1fr_1fr] items-center px-2 py-[3px] text-xs tabular-nums hover:bg-muted/60">
      <div className={cn('absolute inset-y-0 right-0', ask ? 'bg-down/10' : 'bg-up/10')} style={{ width: `${(level.qty / max) * 100}%` }} />
      <span className="relative text-left text-[11px] text-muted-foreground">{ask ? '매도' : '매수'}</span>
      <span className={cn('relative text-right font-medium', ask ? 'text-down' : 'text-up')}>{formatInt(level.price)}</span>
      <span className="relative text-right">{formatInt(level.qty)}</span>
    </button>
  )
}

export function OrderBookPanel({ stock, book, onPick }: { stock: Stock; book: OrderBook; onPick: (price: number) => void }) {
  const max = Math.max(...book.asks.map((l) => l.qty), ...book.bids.map((l) => l.qty), 1)
  const bidShare = (book.totalBidQty / (book.totalBidQty + book.totalAskQty)) * 100
  return (
    <Region title="호가" hint="5초 자동 갱신" emptyText="호가 정보 없음" loadingKind="rows" contentClassName="p-0">
      <div className="grid grid-cols-[2.5rem_1fr_1fr] px-2 py-1 text-[11px] text-muted-foreground">
        <span>구분</span>
        <span className="text-right">호가</span>
        <span className="text-right">잔량</span>
      </div>
      {[...book.asks].reverse().map((l) => (
        <Level key={`a${l.price}`} level={l} max={max} side="SELL" onPick={onPick} />
      ))}
      <div className="flex items-center justify-between border-y bg-muted/60 px-2 py-1.5 text-xs">
        <ToneText value={stock.change} className="text-sm font-semibold">
          {formatInt(stock.price)}
        </ToneText>
        <span className="text-muted-foreground">스프레드 {formatKRW(book.spread)}</span>
      </div>
      {book.bids.map((l) => (
        <Level key={`b${l.price}`} level={l} max={max} side="BUY" onPick={onPick} />
      ))}
      <div className="grid gap-1.5 border-t p-2 text-xs">
        <div className="flex justify-between tabular-nums">
          <span className="text-down">총 매도잔량 {formatQty(book.totalAskQty, '')}</span>
          <span className="text-up">총 매수잔량 {formatQty(book.totalBidQty, '')}</span>
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full">
          <div className="bg-up" style={{ width: `${bidShare}%` }} />
          <div className="flex-1 bg-down" />
        </div>
        <span className="text-center text-[11px] text-muted-foreground">매수 {bidShare.toFixed(1)}% : 매도 {(100 - bidShare).toFixed(1)}%</span>
      </div>
    </Region>
  )
}

export function TickPanel({ ticks }: { ticks: Tick[] }) {
  return (
    <Region title="최근 체결" hint="5초 자동 갱신" emptyText="체결 정보 없음" loadingKind="rows" contentClassName="p-0">
      <div className="max-h-[34rem] overflow-auto">
        <table className="w-full text-xs tabular-nums">
          <thead className="sticky top-0 bg-card text-[11px] text-muted-foreground">
            <tr>
              <th className="px-2 py-1 text-left font-normal">시각</th>
              <th className="px-2 py-1 text-right font-normal">체결가</th>
              <th className="px-2 py-1 text-right font-normal">수량</th>
              <th className="px-2 py-1 text-center font-normal">구분</th>
            </tr>
          </thead>
          <tbody>
            {ticks.map((t, i) => (
              <tr key={i} className="border-t">
                <td className="px-2 py-1 text-left">{t.time}</td>
                <td className="px-2 py-1 text-right">{formatInt(t.price)}</td>
                <td className="px-2 py-1 text-right">{formatInt(t.qty)}</td>
                <td className="px-2 py-1 text-center">
                  <SideBadge side={t.side} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Region>
  )
}
