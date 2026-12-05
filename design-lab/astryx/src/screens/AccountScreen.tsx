import { useMemo, useState } from 'react'
import { Icon } from '@astryxdesign/core/Icon'
import { Button } from '@astryxdesign/core/Button'
import { Grid } from '@astryxdesign/core/Grid'
import { IconButton } from '@astryxdesign/core/IconButton'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { SelectableCard } from '@astryxdesign/core/SelectableCard'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Token } from '@astryxdesign/core/Token'
import { ACCOUNTS, getAccountPnl, getSymbolPnl, getStock, POSITIONS, type MarketType, type Position } from '../shared/data'
import { formatChangeRate, formatInt, formatKRW, formatPercent, formatQty, formatSignedKRW } from '../shared/format'
import { useApp } from '../ui/app-context'
import { RefreshIcon } from '../ui/icons'
import { Area, KpiCard, ModeToken, Num, RangeBar, SourceToken, ToneText } from '../ui/common'
import { asRows, rowSelectPlugin, TOTAL, useSort, type Row } from '../ui/table'

type PRow = Row<Position> & { [TOTAL]?: boolean }

export function AccountScreen() {
  const { accountId, setAccountId, nav, refresh, refreshing, refreshTick } = useApp()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pa = useMemo(() => getAccountPnl(accountId), [accountId, refreshTick])
  const symPnl = useMemo(() => getSymbolPnl(accountId), [accountId])
  const all = useMemo(() => POSITIONS.filter((p) => p.accountId === accountId), [accountId])
  const [q, setQ] = useState('')
  const [market, setMarket] = useState('ALL')
  const [selected, setSelected] = useState<string | null>(null)
  const { plugin, apply } = useSort<Position>('marketValue', 'descending', {
    name: (r) => r.name,
    market: (r) => r.market,
    qty: (r) => r.qty,
    avgPrice: (r) => r.avgPrice,
    price: (r) => r.price,
    marketValue: (r) => r.marketValue,
    pnl: (r) => r.pnl,
    pnlRate: (r) => r.pnlRate,
    weight: (r) => r.weight,
    dayPnl: (r) => r.dayPnl,
  })
  const filtered = useMemo(
    () => all.filter((p) => (market === 'ALL' || p.market === market) && (!q || p.name.includes(q) || p.code.toLowerCase().includes(q.toLowerCase()))),
    [all, q, market],
  )
  const sorted = apply(filtered)
  const total = useMemo(() => {
    const cost = filtered.reduce((a, p) => a + p.costBasis, 0)
    const value = filtered.reduce((a, p) => a + p.marketValue, 0)
    const pnl = filtered.reduce((a, p) => a + p.pnl, 0)
    return {
      [TOTAL]: true,
      accountId,
      code: TOTAL,
      name: '합계',
      market: 'KOSPI' as MarketType,
      sector: '',
      qty: 0,
      avgPrice: 0,
      price: 0,
      costBasis: cost,
      marketValue: value,
      pnl,
      pnlRate: cost ? Math.round((pnl * 10000) / cost) / 100 : 0,
      weight: 0,
      dayPnl: filtered.reduce((a, p) => a + p.dayPnl, 0),
      priceSource: 'LOCAL' as const,
    } as PRow
  }, [filtered, accountId])
  const data = asRows(sorted) as PRow[]
  const rows = filtered.length ? [...data, total] : data
  const sel = all.find((p) => p.code === selected) ?? null
  const selPlugin = useMemo(
    () => rowSelectPlugin<PRow>(selected, (r) => r.code, (r) => !r[TOTAL] && setSelected(r.code === selected ? null : r.code)),
    [selected],
  )
  const bold = (r: PRow, node: React.ReactNode) => (r[TOTAL] ? <Text weight="bold">{node}</Text> : node)
  const symRow = sel ? symPnl.find((x) => x.code === sel.code) : undefined
  const stock = sel ? getStock(sel.code) : null

  return (
    <VStack gap={4} padding={4}>
      <Area title="계좌" rows={2} isEmpty={ACCOUNTS.length === 0} emptyText="등록된 계좌가 없습니다">
        <Grid columns={{ minWidth: 320 }} gap={3}>
          {ACCOUNTS.map((a) => (
            <SelectableCard key={a.id} label={a.name} isSelected={a.id === accountId} onChange={() => setAccountId(a.id)} padding={3}>
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" gap={2}>
                  <Text weight="semibold">{a.name}</Text>
                  <HStack gap={1}>
                    <ModeToken mode={a.mode} />
                    <Token size="sm" color="gray" label={a.type} />
                  </HStack>
                </HStack>
                <Text type="supporting">{a.mode === 'LOCAL' ? '로컬 체결 엔진' : '한국투자증권 모의투자 연동'}</Text>
                <HStack gap={4} wrap="wrap">
                  <VStack gap={0.5}>
                    <Text type="supporting">예수금</Text>
                    <Num weight="semibold">{formatKRW(a.cash)}</Num>
                  </VStack>
                  <VStack gap={0.5}>
                    <Text type="supporting">가용 예수금</Text>
                    <Num weight="semibold">{formatKRW(a.available)}</Num>
                  </VStack>
                  <VStack gap={0.5}>
                    <Text type="supporting">상태</Text>
                    <StatusDot variant={a.active ? 'success' : 'neutral'} label={a.active ? '활성' : '비활성'} />
                  </VStack>
                </HStack>
              </VStack>
            </SelectableCard>
          ))}
        </Grid>
      </Area>

      <Area title="계좌 요약" rows={2}>
        <Grid columns={{ minWidth: 170 }} gap={3}>
          <KpiCard label="총자산" value={formatKRW(pa.totalEquity)} />
          <KpiCard label="초기 자본" value={formatKRW(pa.initialCapital)} />
          <KpiCard label="예수금" value={formatKRW(pa.cash)} />
          <KpiCard label="가용 예수금" value={formatKRW(pa.available)} />
          <KpiCard label="평가금액" value={formatKRW(pa.marketValue)} />
          <KpiCard label="미실현 손익" value={formatSignedKRW(pa.unrealizedPnl)} subValue={pa.unrealizedPnl} sub={formatChangeRate(pa.marketValue ? Math.round((pa.unrealizedPnl * 10000) / Math.max(1, pa.marketValue - pa.unrealizedPnl)) / 100 : 0)} />
          <KpiCard label="실현 손익" value={formatSignedKRW(pa.realizedPnl)} subValue={pa.realizedPnl} sub={`누적 수익률 ${formatChangeRate(pa.totalReturn)}`} />
        </Grid>
      </Area>

      <Area
        title="보유 포지션"
        subtitle={`${filtered.length}종목`}
        padded={false}
        rows={6}
        isEmpty={all.length === 0}
        emptyText="보유 포지션이 없습니다"
        extra={
          <HStack gap={2} vAlign="center" wrap="wrap">
            <TextInput size="sm" label="종목 검색" isLabelHidden placeholder="종목명·코드" value={q} onChange={(v: string) => setQ(v)} width={180} />
            <Selector
              size="sm"
              label="시장"
              isLabelHidden
              value={market}
              onChange={(v: string) => setMarket(v)}
              options={[{ value: 'ALL', label: '전체 시장' }, 'KOSPI', 'KOSDAQ', 'NASDAQ'].map((o) => (typeof o === 'string' ? { value: o, label: o } : o))}
              width={130}
            />
            <IconButton label="포지션 새로고침" icon={<Icon icon={RefreshIcon} />} variant="ghost" size="sm" isLoading={refreshing} onClick={refresh} />
          </HStack>
        }
      >
        <Table<PRow>
          density="compact"
          data={rows}
          idKey="code"
          plugins={{ sortable: plugin, select: selPlugin }}
          columns={[
            {
              key: 'name',
              header: '종목',
              sortable: true,
              renderCell: (r) =>
                r[TOTAL] ? (
                  <Text weight="bold">합계</Text>
                ) : (
                  <VStack gap={0}>
                    <Text weight="medium">{r.name}</Text>
                    <Text type="supporting">{r.code}</Text>
                  </VStack>
                ),
            },
            { key: 'market', header: '시장', align: 'center', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : r.market) },
            { key: 'qty', header: '수량', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatQty(r.qty)}</Num>) },
            { key: 'avgPrice', header: '평균단가', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatKRW(r.avgPrice)}</Num>) },
            { key: 'price', header: '현재가', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : r.price > 0 ? <Num>{formatKRW(r.price)}</Num> : '-') },
            { key: 'marketValue', header: '평가금액', align: 'end', sortable: true, renderCell: (r) => bold(r, <Num>{formatKRW(r.marketValue)}</Num>) },
            { key: 'pnl', header: '미실현 손익', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.pnl} weight={r[TOTAL] ? 'bold' : undefined}>{formatSignedKRW(r.pnl)}</ToneText> },
            { key: 'pnlRate', header: '수익률', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.pnlRate} weight={r[TOTAL] ? 'bold' : undefined}>{formatChangeRate(r.pnlRate)}</ToneText> },
            { key: 'weight', header: '비중', align: 'end', sortable: true, renderCell: (r) => (r[TOTAL] ? '' : <Num>{formatPercent(r.weight)}</Num>) },
            { key: 'dayPnl', header: '당일손익', align: 'end', sortable: true, renderCell: (r) => <ToneText value={r.dayPnl} weight={r[TOTAL] ? 'bold' : undefined}>{formatSignedKRW(r.dayPnl)}</ToneText> },
            { key: 'priceSource', header: '가격소스', align: 'center', renderCell: (r) => (r[TOTAL] ? '' : <SourceToken source={r.priceSource} />) },
            {
              key: 'order',
              header: '',
              align: 'center',
              renderCell: (r) => (r[TOTAL] ? '' : <Button size="sm" label="주문" onClick={() => nav('order', { code: r.code })} />),
            },
          ]}
        />
      </Area>

      <Area title="포지션 상세" subtitle={sel ? `${sel.name} (${sel.code})` : undefined} rows={2}>
        {sel && stock ? (
          <VStack gap={3}>
            <MetadataList orientation="horizontal">
              <MetadataListItem label="매입금액">{formatKRW(sel.costBasis)}</MetadataListItem>
              <MetadataListItem label="평가금액">{formatKRW(sel.marketValue)}</MetadataListItem>
              <MetadataListItem label="미실현 손익"><ToneText value={sel.pnl}>{formatSignedKRW(sel.pnl)}</ToneText></MetadataListItem>
              <MetadataListItem label="실현 손익"><ToneText value={symRow?.realizedPnl ?? 0}>{formatSignedKRW(symRow?.realizedPnl ?? 0)}</ToneText></MetadataListItem>
              <MetadataListItem label="전략 자동 체결 비중">{formatPercent(symRow?.strategyShare ?? 0)}</MetadataListItem>
            </MetadataList>
            <VStack gap={1}>
              <HStack hAlign="between">
                <Text type="supporting">52주 최저 {formatInt(stock.low52)}</Text>
                <Text type="supporting">현재가 {formatInt(sel.price)}</Text>
                <Text type="supporting">52주 최고 {formatInt(stock.high52)}</Text>
              </HStack>
              <RangeBar label="52주 고저 내 위치" value={sel.price} low={stock.low52} high={stock.high52} />
            </VStack>
          </VStack>
        ) : (
          <Text color="secondary">표에서 행을 클릭하면 상세가 표시됩니다</Text>
        )}
      </Area>
    </VStack>
  )
}
