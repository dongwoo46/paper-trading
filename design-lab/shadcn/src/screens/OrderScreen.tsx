import { useMemo, useState } from 'react'
import { useApp } from '@/lib/app-context'
import { getOrderBook, getRecentTicks, getStock, STOCKS, type OrderType } from '@/shared/data'
import { OrderBookPanel, TickPanel } from './order/OrderBookPanel'
import { OrderForm } from './order/OrderForm'
import { PendingOrders } from './order/PendingOrders'
import { StockHeader } from './order/StockHeader'

export function OrderScreen() {
  const { params } = useApp()
  const [code, setCode] = useState(params.code ?? STOCKS[0].code)
  const stock = getStock(code)
  const [priceText, setPriceText] = useState(String(stock.price))
  const [otype, setOtype] = useState<OrderType>('LIMIT')
  const book = useMemo(() => getOrderBook(code), [code])
  const ticks = useMemo(() => getRecentTicks(code, 30), [code])

  const changeStock = (next: string) => {
    setCode(next)
    setPriceText(String(getStock(next).price))
  }

  return (
    <div className="grid gap-3">
      <StockHeader stock={stock} onChange={changeStock} />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,5fr)]">
        <OrderBookPanel
          stock={stock}
          book={book}
          onPick={(p) => {
            setPriceText(String(p))
            setOtype('LIMIT')
          }}
        />
        <TickPanel ticks={ticks} />
        <div className="lg:col-span-2 xl:col-span-1">
          <OrderForm key={code} stock={stock} priceText={priceText} setPriceText={setPriceText} otype={otype} setOtype={setOtype} />
        </div>
      </div>
      <PendingOrders />
    </div>
  )
}
