import { useEffect, useMemo, useState } from 'react'
import { Icon } from '@astryxdesign/core/Icon'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { Heading } from '@astryxdesign/core/Heading'
import { IconButton } from '@astryxdesign/core/IconButton'
import { List, ListItem } from '@astryxdesign/core/List'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { ToggleButton } from '@astryxdesign/core/ToggleButton'
import { Token } from '@astryxdesign/core/Token'
import { POSITIONS, STOCKS, getCandles, getStock, type Timeframe } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatQty, formatSignedInt, formatSignedKRW, formatVolume } from '../shared/format'
import { useApp } from '../ui/app-context'
import { RefreshIcon } from '../ui/icons'
import { Area, Num, RangeBar, ToneText } from '../ui/common'
import { Legend, PriceChart, type Hover, type Overlay } from '../ui/charts'

const sma = (c: number[], n: number): (number | null)[] => c.map((_, i) => (i + 1 < n ? null : c.slice(i + 1 - n, i + 1).reduce((a, b) => a + b, 0) / n))
function bollinger(c: number[], n = 20, k = 2) {
  const mid = sma(c, n)
  const up: (number | null)[] = []
  const lo: (number | null)[] = []
  c.forEach((_, i) => {
    const m = mid[i]
    if (m === null) { up.push(null); lo.push(null); return }
    const sd = Math.sqrt(c.slice(i + 1 - n, i + 1).reduce((a, b) => a + (b - m) ** 2, 0) / n)
    up.push(m + k * sd)
    lo.push(m - k * sd)
  })
  return { mid, up, lo }
}
const IND = [
  { id: 'ma5', label: 'MA5', color: '--color-data-categorical-orange' },
  { id: 'ma20', label: 'MA20', color: '--color-data-categorical-purple' },
  { id: 'ma60', label: 'MA60', color: '--color-data-categorical-teal' },
  { id: 'bb', label: '볼린저(20,2σ)', color: '--color-data-categorical-blue' },
]

export function ChartScreen() {
  const { params, accountId, nav, refresh, refreshing, refreshTick, strategies } = useApp()
  const [code, setCode] = useState(params.code ?? '005930')
  useEffect(() => { if (params.code) setCode(params.code) }, [params.code])
  const [q, setQ] = useState('')
  const [market, setMarket] = useState('ALL')
  const [order, setOrder] = useState('name')
  const [tf, setTf] = useState<Timeframe>('1d')
  const [span, setSpan] = useState('63')
  const [on, setOn] = useState<string[]>(['ma20'])
  const [hover, setHover] = useState<Hover | null>(null)

  const stock = getStock(code)
  const list = useMemo(() => {
    const f = STOCKS.filter((s) => (market === 'ALL' || s.market === market) && (!q || s.name.includes(q) || s.code.toLowerCase().includes(q.toLowerCase())))
    return [...f].sort((a, b) => (order === 'name' ? a.name.localeCompare(b.name, 'ko') : order === 'rate' ? b.changeRate - a.changeRate : b.tradeAmount - a.tradeAmount))
  }, [q, market, order])

  const all = useMemo(() => getCandles(code, tf), [code, tf, refreshTick])
  const n = tf === '1d' && span !== 'all' ? Number(span) : all.length
  const candles = useMemo(() => all.slice(-n), [all, n])
  const overlays = useMemo<Overlay[]>(() => {
    const closes = all.map((c) => c.close)
    const cut = <T,>(a: T[]) => a.slice(-n)
    const out: Overlay[] = []
    const add = (id: string, name: string, color: string, v: (number | null)[]) => out.push({ id, name, color, values: cut(v) })
    if (on.includes('ma5')) add('ma5', 'MA5', IND[0].color, sma(closes, 5))
    if (on.includes('ma20')) add('ma20', 'MA20', IND[1].color, sma(closes, 20))
    if (on.includes('ma60')) add('ma60', 'MA60', IND[2].color, sma(closes, 60))
    if (on.includes('bb')) {
      const b = bollinger(closes)
      add('bb-up', 'BB 상단', IND[3].color, b.up)
      add('bb-mid', 'BB 중심', IND[3].color, b.mid)
      add('bb-lo', 'BB 하단', IND[3].color, b.lo)
    }
    return out
  }, [all, n, on])

  const closes = all.map((c) => c.close)
  const last = closes[closes.length - 1]
  const ma20 = sma(closes, 20)[closes.length - 1]
  const bb = bollinger(closes)
  const upL = bb.up[closes.length - 1]
  const loL = bb.lo[closes.length - 1]
  const disparity = ma20 ? ((last / ma20 - 1) * 100) : null
  const pctB = upL !== null && loL !== null && upL !== loL ? ((last - loL) / (upL - loL)) * 100 : null
  const holding = POSITIONS.find((p) => p.accountId === accountId && p.code === code)
  const opStrategies = strategies.filter((x) => x.approval === 'OPERATING' && x.engine === 'RUNNING' && x.universe.includes(code))
  const shown = hover?.candle ?? candles[candles.length - 1]

  return (
    <div className="grid grid-cols-[300px_minmax(0,1fr)_320px] gap-4 p-4 max-2xl:grid-cols-[300px_minmax(0,1fr)] max-lg:grid-cols-1">
      <Area title="종목" subtitle={`${list.length}개`} rows={8} padded={false} isEmpty={list.length === 0} emptyText="검색 결과가 없습니다">
        <VStack gap={2} paddingInline={4} paddingBlockEnd={3}>
          <TextInput size="sm" label="종목 검색" isLabelHidden placeholder="종목명·코드" value={q} onChange={(v: string) => setQ(v)} />
          <SegmentedControl size="sm" label="시장" value={market} onChange={setMarket}>
            {['ALL', 'KOSPI', 'KOSDAQ', 'NASDAQ'].map((m) => <SegmentedControlItem key={m} value={m} label={m === 'ALL' ? '전체' : m} />)}
          </SegmentedControl>
          <SegmentedControl size="sm" label="정렬" value={order} onChange={setOrder}>
            <SegmentedControlItem value="name" label="이름" />
            <SegmentedControlItem value="rate" label="등락률" />
            <SegmentedControlItem value="amount" label="거래대금" />
          </SegmentedControl>
        </VStack>
        <List hasDividers density="compact">
          {list.map((s) => (
            <ListItem
              key={s.code}
              itemKey={s.code}
              label={s.name}
              description={s.code}
              isSelected={s.code === code}
              onClick={() => setCode(s.code)}
              endContent={
                <VStack hAlign="end" gap={0}>
                  <Num weight="semibold">{formatInt(s.price)}</Num>
                  <ToneText value={s.changeRate} type="supporting">{formatChangeRate(s.changeRate)}</ToneText>
                </VStack>
              }
            />
          ))}
        </List>
      </Area>

      <Area
        title={`${stock.name} 차트`}
        rows={10}
        extra={
          <HStack gap={2} wrap="wrap" vAlign="center">
            <SegmentedControl size="sm" label="타임프레임" value={tf} onChange={(v: string) => setTf(v as Timeframe)}>
              <SegmentedControlItem value="1m" label="1분" />
              <SegmentedControlItem value="5m" label="5분" />
              <SegmentedControlItem value="1d" label="1일" />
            </SegmentedControl>
            {tf === '1d' && (
              <SegmentedControl size="sm" label="기간" value={span} onChange={setSpan}>
                <SegmentedControlItem value="21" label="1개월" />
                <SegmentedControlItem value="63" label="3개월" />
                <SegmentedControlItem value="all" label="전체" />
              </SegmentedControl>
            )}
            <IconButton label="차트 새로고침" icon={<Icon icon={RefreshIcon} />} variant="ghost" size="sm" isLoading={refreshing} onClick={refresh} />
          </HStack>
        }
      >
        <VStack gap={2}>
          <HStack gap={1} wrap="wrap">
            {IND.map((i) => (
              <ToggleButton key={i.id} size="sm" label={i.label} isPressed={on.includes(i.id)} onPressedChange={(p: boolean) => setOn(p ? [...on, i.id] : on.filter((x) => x !== i.id))} />
            ))}
          </HStack>
          {on.length > 0 && <Legend items={IND.filter((i) => on.includes(i.id)).map((i) => ({ name: i.label, token: i.color }))} />}
          {shown && (
            <HStack gap={3} wrap="wrap">
              <Text weight="semibold">{shown.time.replace('T', ' ')}</Text>
              <Text type="supporting">시 <span className="tabular-nums">{formatInt(shown.open)}</span></Text>
              <Text type="supporting">고 <span className="tabular-nums">{formatInt(shown.high)}</span></Text>
              <Text type="supporting">저 <span className="tabular-nums">{formatInt(shown.low)}</span></Text>
              <Text type="supporting">종 <span className="tabular-nums">{formatInt(shown.close)}</span></Text>
              <Text type="supporting">거래량 <span className="tabular-nums">{formatVolume(shown.volume)}</span></Text>
              {hover?.overlays.filter((o) => o.value !== null).map((o) => (
                <Text key={o.name} type="supporting">{o.name} <span className="tabular-nums">{formatInt(o.value as number)}</span></Text>
              ))}
            </HStack>
          )}
          <PriceChart candles={candles} overlays={overlays} onHover={setHover} height={520} avgPrice={holding?.avgPrice} />
        </VStack>
      </Area>

      <Area title="종목 요약" rows={6}>
        <VStack gap={3}>
          <VStack gap={1}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Heading level={4}>{stock.name}</Heading>
              <Text type="supporting">{stock.code}</Text>
              <Token size="sm" color="gray" label={stock.market} />
              <Token size="sm" label={stock.sector} />
            </HStack>
            <Text type="display-3" weight="semibold"><span className="tabular-nums">{formatKRW(stock.price)}</span></Text>
            <ToneText value={stock.change} weight="semibold">{`${formatSignedInt(stock.change)} (${formatChangeRate(stock.changeRate)})`}</ToneText>
          </VStack>
          <MetadataList columns={2}>
            <MetadataListItem label="시가">{formatInt(stock.open)}</MetadataListItem>
            <MetadataListItem label="고가">{formatInt(stock.dayHigh)}</MetadataListItem>
            <MetadataListItem label="저가">{formatInt(stock.dayLow)}</MetadataListItem>
            <MetadataListItem label="거래량">{formatVolume(stock.volume)}</MetadataListItem>
            <MetadataListItem label="거래대금">{formatInt(Math.round(stock.tradeAmount / 100_000_000))}억</MetadataListItem>
            <MetadataListItem label="베타">{stock.beta.toFixed(2)}</MetadataListItem>
          </MetadataList>
          <VStack gap={1}>
            <HStack hAlign="between"><Text type="supporting">52주 {formatInt(stock.low52)}</Text><Text type="supporting">{formatInt(stock.high52)}</Text></HStack>
            <RangeBar label="52주 고저 내 위치" value={stock.price} low={stock.low52} high={stock.high52} />
          </VStack>
          <Card padding={3} variant="muted">
            <VStack gap={1}>
              <HStack hAlign="between"><Text type="supporting">20일선 이격</Text><Num>{disparity === null ? '-' : formatChangeRate(disparity)}</Num></HStack>
              <HStack hAlign="between"><Text type="supporting">볼린저 %B</Text><Num>{pctB === null ? '-' : formatPercent(pctB)}</Num></HStack>
            </VStack>
          </Card>
          {opStrategies.length > 0 && <Text type="supporting">운영 전략: {opStrategies.map((x) => x.name).join(', ')}</Text>}
          {holding && (
            <HStack hAlign="between" wrap="wrap" gap={2}>
              <Text type="supporting">보유: {formatQty(holding.qty)} · 평균 {formatInt(holding.avgPrice)}</Text>
              <ToneText value={holding.pnl}>{formatSignedKRW(holding.pnl)}</ToneText>
            </HStack>
          )}
          <Button label="주문하기" variant="primary" onClick={() => nav('order', { code })} />
        </VStack>
      </Area>
    </div>
  )
}
