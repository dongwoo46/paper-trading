import { useMemo, useState } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/lib/app-context'
import { ACCOUNTS, getAccountPnl, getStock, getSymbolPnl, POSITIONS, type MarketType, type Position } from '@/shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatQty, formatSignedKRW } from '@/shared/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DataTable, KpiCard, ModeBadge, RangeBar, Region, SourceBadge, ToneText, type Column } from '@/components/kit'

const MARKETS = ['ALL', 'KOSPI', 'KOSDAQ', 'NASDAQ'] as const

export function AccountScreen() {
  const { accountId, setAccountId, nav, refreshing, refresh } = useApp()
  const [query, setQuery] = useState('')
  const [market, setMarket] = useState<(typeof MARKETS)[number]>('ALL')
  const [selected, setSelected] = useState<string | null>(null)

  const pnl = useMemo(() => getAccountPnl(accountId), [accountId])
  const symbolPnl = useMemo(() => getSymbolPnl(accountId), [accountId])
  const all = useMemo(() => POSITIONS.filter((p) => p.accountId === accountId), [accountId])
  const rows = useMemo(
    () => all.filter((p) => (market === 'ALL' || p.market === (market as MarketType)) && (query === '' || p.name.includes(query) || p.code.toLowerCase().includes(query.toLowerCase()))),
    [all, market, query],
  )
  const sel = all.find((p) => p.code === selected) ?? null
  const evalSum = rows.reduce((a, p) => a + p.marketValue, 0)
  const pnlSum = rows.reduce((a, p) => a + p.pnl, 0)
  const costSum = rows.reduce((a, p) => a + p.costBasis, 0)
  const daySum = rows.reduce((a, p) => a + p.dayPnl, 0)

  const columns: Column<Position>[] = [
    {
      key: 'name',
      header: '종목',
      cell: (p) => (
        <span className="grid leading-tight">
          <span className="font-medium">{p.name}</span>
          <span className="text-[11px] text-muted-foreground">{p.code}</span>
        </span>
      ),
      sort: (a, b) => a.name.localeCompare(b.name),
    },
    { key: 'market', header: '시장', align: 'center', cell: (p) => <Badge variant="outline">{p.market}</Badge> },
    { key: 'qty', header: '수량', align: 'right', cell: (p) => formatQty(p.qty), sort: (a, b) => a.qty - b.qty },
    { key: 'avg', header: '평균단가', align: 'right', cell: (p) => formatKRW(p.avgPrice), sort: (a, b) => a.avgPrice - b.avgPrice },
    { key: 'price', header: '현재가', align: 'right', cell: (p) => (p.price > 0 ? formatKRW(p.price) : '-'), sort: (a, b) => a.price - b.price },
    { key: 'mv', header: '평가금액', align: 'right', cell: (p) => formatKRW(p.marketValue), sort: (a, b) => a.marketValue - b.marketValue },
    { key: 'pnl', header: '미실현 손익', align: 'right', cell: (p) => <ToneText value={p.pnl}>{formatSignedKRW(p.pnl)}</ToneText>, sort: (a, b) => a.pnl - b.pnl },
    { key: 'rate', header: '수익률', align: 'right', cell: (p) => <ToneText value={p.pnlRate}>{formatChangeRate(p.pnlRate)}</ToneText>, sort: (a, b) => a.pnlRate - b.pnlRate },
    { key: 'weight', header: '비중', align: 'right', cell: (p) => formatPercent(p.weight), sort: (a, b) => a.weight - b.weight },
    { key: 'day', header: '당일손익', align: 'right', cell: (p) => <ToneText value={p.dayPnl}>{formatSignedKRW(p.dayPnl)}</ToneText>, sort: (a, b) => a.dayPnl - b.dayPnl },
    { key: 'src', header: '가격소스', align: 'center', cell: (p) => <SourceBadge source={p.priceSource} /> },
    {
      key: 'act',
      header: '',
      align: 'center',
      cell: (p) => (
        <Button
          size="xs"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation()
            nav('order', { code: p.code })
          }}
        >
          주문
        </Button>
      ),
    },
  ]

  const symbol = sel ? symbolPnl.find((r) => r.code === sel.code) : undefined
  const realized = symbol?.realizedPnl ?? 0
  const strategyShare = symbol?.strategyShare ?? 0
  const stock = sel ? getStock(sel.code) : null

  return (
    <div className="grid gap-3">
      <Region title="계좌" hint={`${ACCOUNTS.length}개`} emptyText="등록된 계좌가 없습니다" loadingKind="block">
        <div className="grid gap-3 md:grid-cols-2">
          {ACCOUNTS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAccountId(a.id)}
              className={cn('grid gap-2 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50', a.id === accountId && 'border-primary ring-1 ring-primary')}
            >
              <div className="flex items-center gap-2">
                <span className="font-semibold">{a.name}</span>
                <ModeBadge mode={a.mode} />
                <Badge variant="outline">{a.type}</Badge>
                <Badge variant={a.active ? 'secondary' : 'outline'} className="ml-auto">
                  {a.active ? '활성' : '비활성'}
                </Badge>
              </div>
              <span className="text-xs text-muted-foreground">{a.mode === 'LOCAL' ? '로컬 체결 엔진' : '한국투자증권 모의투자 연동'}</span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <span className="text-muted-foreground">
                  예수금 <span className="ml-1 text-sm font-medium text-foreground tabular-nums">{formatKRW(a.cash)}</span>
                </span>
                <span className="text-muted-foreground">
                  가용 예수금 <span className="ml-1 text-sm font-medium text-foreground tabular-nums">{formatKRW(a.available)}</span>
                </span>
              </div>
            </button>
          ))}
        </div>
      </Region>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <KpiCard label="총자산" value={formatKRW(pnl.totalEquity)} />
        <KpiCard label="초기 자본" value={formatKRW(pnl.initialCapital)} />
        <KpiCard label="예수금" value={formatKRW(pnl.cash)} />
        <KpiCard label="가용 예수금" value={formatKRW(pnl.available)} />
        <KpiCard label="평가금액" value={formatKRW(pnl.marketValue)} />
        <KpiCard label="미실현 손익" value={formatSignedKRW(pnl.unrealizedPnl)} valueTone={pnl.unrealizedPnl} />
        <KpiCard label="실현 손익" value={formatSignedKRW(pnl.realizedPnl)} valueTone={pnl.realizedPnl} sub={`누적 수익률 ${formatChangeRate(pnl.totalReturn)}`} subTone={pnl.totalReturn} />
      </div>

      <Region
        title="보유 포지션"
        hint={`${rows.length}종목`}
        emptyText="보유 포지션이 없습니다"
        loadingKind="rows"
        actions={
          <>
            <div className="relative">
              <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="종목명·코드" className="h-7 w-36 pl-7 text-xs" />
            </div>
            <ToggleGroup variant="outline" size="sm" spacing={0} value={[market]} onValueChange={(v) => v.length && setMarket(v[0] as (typeof MARKETS)[number])}>
              {MARKETS.map((m) => (
                <ToggleGroupItem key={m} value={m}>
                  {m === 'ALL' ? '전체' : m}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Button size="icon-sm" variant="outline" aria-label="포지션 새로고침" onClick={refresh} disabled={refreshing}>
              <RefreshCw className={cn(refreshing && 'animate-spin')} />
            </Button>
          </>
        }
      >
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(p) => p.code}
          defaultSort={{ key: 'mv', dir: 'desc' }}
          selectedKey={selected}
          onRowClick={(p) => setSelected(p.code)}
          footer={
            <tr>
              <td colSpan={5}>합계</td>
              <td className="text-right tabular-nums">{formatKRW(evalSum)}</td>
              <td className="text-right tabular-nums">
                <ToneText value={pnlSum}>{formatSignedKRW(pnlSum)}</ToneText>
              </td>
              <td className="text-right tabular-nums">
                <ToneText value={pnlSum}>{formatChangeRate(costSum === 0 ? 0 : (pnlSum / costSum) * 100)}</ToneText>
              </td>
              <td />
              <td className="text-right tabular-nums">
                <ToneText value={daySum}>{formatSignedKRW(daySum)}</ToneText>
              </td>
              <td colSpan={2} />
            </tr>
          }
        />
      </Region>

      <Region title="포지션 상세" hint={sel ? `${sel.name} (${sel.code})` : undefined}>
        {sel && stock ? (
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
            <Summary label="매입금액" value={formatKRW(sel.costBasis)} />
            <Summary label="평가금액" value={formatKRW(sel.marketValue)} />
            <Summary label="미실현 손익" value={<ToneText value={sel.pnl}>{formatSignedKRW(sel.pnl)}</ToneText>} />
            <Summary label="실현 손익" value={<ToneText value={realized}>{formatSignedKRW(realized)}</ToneText>} />
            <Summary label="전략 자동 체결 비중" value={formatPercent(strategyShare)} />
            <div className="grid gap-1.5">
              <span className="text-xs text-muted-foreground">52주 고저 내 위치</span>
              <RangeBar low={stock.low52} high={stock.high52} value={stock.price} />
              <span className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>{formatInt(stock.low52)}</span>
                <span>{formatInt(stock.high52)}</span>
              </span>
            </div>
          </div>
        ) : (
          <p className="py-4 text-center text-muted-foreground">표에서 포지션을 선택하면 상세가 표시됩니다</p>
        )}
      </Region>
    </div>
  )
}

function Summary({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  )
}
