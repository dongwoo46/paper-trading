import { useApp } from '@/lib/app-context'
import { STRATEGIES, type Stock } from '@/shared/data'
import { formatChangeRate, formatInt, formatKRW, formatSignedInt, formatVolume } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { RangeBar, Region, ToneText } from '@/components/kit'
import { StockCombobox } from '@/components/stock-combobox'

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="text-xs font-medium tabular-nums">{value}</span>
    </div>
  )
}

export function StockHeader({ stock, onChange }: { stock: Stock; onChange: (code: string) => void }) {
  const { regionState } = useApp()
  const operating = STRATEGIES.filter((st) => st.approval === 'OPERATING' && st.universe.includes(stock.code))
  return (
    <Region title="종목" actions={<StockCombobox value={stock.code} onChange={onChange} className="w-56" />}>
      {regionState === 'loading' ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div className="grid gap-1">
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold">{stock.name}</span>
                <span className="text-muted-foreground">{stock.code}</span>
                <Badge variant="outline">{stock.market}</Badge>
                <span className="text-xs text-muted-foreground">{stock.sector}</span>
              </div>
              <div className="flex items-baseline gap-3">
                <ToneText value={stock.change} className="text-3xl font-semibold leading-none">
                  {formatInt(stock.price)}
                </ToneText>
                <ToneText value={stock.change}>{formatSignedInt(stock.change)}</ToneText>
                <ToneText value={stock.changeRate}>{formatChangeRate(stock.changeRate)}</ToneText>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-3 gap-x-6 gap-y-2 md:grid-cols-4 xl:grid-cols-7">
              <Fact label="시가" value={formatKRW(stock.open)} />
              <Fact label="고가" value={formatKRW(stock.dayHigh)} />
              <Fact label="저가" value={formatKRW(stock.dayLow)} />
              <Fact label="거래량" value={formatVolume(stock.volume)} />
              <Fact label="거래대금" value={formatKRW(stock.tradeAmount)} />
              <Fact label="52주 최고" value={formatKRW(stock.high52)} />
              <Fact label="52주 최저" value={formatKRW(stock.low52)} />
              <Fact label="베타" value={stock.beta.toFixed(2)} />
            </div>
          </div>
          <div className="grid gap-1">
            <span className="text-[11px] text-muted-foreground">52주 고저 내 현재가 위치</span>
            <RangeBar low={stock.low52} high={stock.high52} value={stock.price} />
          </div>
          {operating.length > 0 && (
            <p className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs">
              이 종목을 운영 중인 전략: <b>{operating.map((o) => o.name).join(', ')}</b> (전략 자동 주문 발생 가능)
            </p>
          )}
        </div>
      )}
    </Region>
  )
}
