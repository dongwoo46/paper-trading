import { useMemo, useState } from 'react'
import { ActionIcon, Badge, Button, Group, Loader, Paper, RingProgress, SegmentedControl, SimpleGrid, Stack, Table, Text, TextInput } from '@mantine/core'
import { IconRefresh, IconSearch } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { Area, Delta, Kpi, ModeBadge, RangeBar, SortTh } from '../ui'
import { TOTAL_ROW_STYLE, useSort } from '../uiUtil'
import { ACCOUNTS, getAccountPnl, getStock, getSymbolPnl, POSITIONS, type MarketType, type Position, type PriceSource } from '../shared/data'
import { formatChangeRate, formatKRW, formatPercent, formatQty, formatSignedKRW } from '../shared/format'

const MARKETS = ['전체', 'KOSPI', 'KOSDAQ', 'NASDAQ']
const SOURCE_COLOR: Record<PriceSource, string> = { KIS_WS: 'green', KIS_REST: 'yellow', LOCAL: 'gray' }
const GET: Record<string, (p: Position) => number | string> = {
  name: (p) => p.name, market: (p) => p.market, qty: (p) => p.qty, avgPrice: (p) => p.avgPrice, price: (p) => p.price,
  marketValue: (p) => p.marketValue, pnl: (p) => p.pnl, pnlRate: (p) => p.pnlRate, weight: (p) => p.weight, dayPnl: (p) => p.dayPnl,
}

export default function AccountScreen() {
  const { accountId, setAccountId, go, demo, setDemo, refreshing, refresh } = useApp()
  const [q, setQ] = useState('')
  const [market, setMarket] = useState('전체')
  const [sel, setSel] = useState<string | null>(null)
  const acc = ACCOUNTS.find((a) => a.id === accountId) ?? ACCOUNTS[0]
  const ap = getAccountPnl(accountId)
  const all = useMemo(() => POSITIONS.filter((p) => p.accountId === accountId), [accountId])
  const rows = useMemo(
    () => all.filter((p) => (market === '전체' || p.market === (market as MarketType)) && (p.name.toLowerCase().includes(q.toLowerCase()) || p.code.toLowerCase().includes(q.toLowerCase()))),
    [all, q, market],
  )
  const { sorted, key, dir, toggle } = useSort(rows, 'marketValue', 'desc', GET)
  const cur = all.find((p) => p.code === sel) ?? null
  const tot = rows.reduce((a, p) => ({ v: a.v + p.marketValue, pnl: a.pnl + p.pnl, cost: a.cost + p.costBasis, day: a.day + p.dayPnl }), { v: 0, pnl: 0, cost: 0, day: 0 })
  const th = { sortKey: key, dir, onSort: toggle }

  return (
    <Stack gap="sm">
      <Area title="계좌" emptyText="등록된 계좌가 없습니다" skeleton={3}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {(demo === 'empty' ? [] : ACCOUNTS).map((a) => {
            const on = a.id === accountId
            return (
              <Paper key={a.id} p="sm" component="button" onClick={() => setAccountId(a.id)} aria-pressed={on}
                style={{ textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer', borderColor: on ? 'var(--mantine-color-indigo-filled)' : undefined, borderWidth: on ? 2 : 1, background: on ? 'var(--mantine-color-indigo-light)' : undefined }}>
                <Group justify="space-between" mb={2}>
                  <Group gap={6}><Text fw={700} size="sm">{a.name}</Text><ModeBadge mode={a.mode} /><Badge color="gray" size="sm">{a.type}</Badge></Group>
                  <Badge color={a.active ? 'green' : 'gray'} variant="dot" size="sm">{a.active ? '활성' : '비활성'}</Badge>
                </Group>
                <Text size="xs" c="dimmed" mb={6}>{a.mode === 'LOCAL' ? '로컬 체결 엔진' : '한국투자증권 모의투자 연동'}</Text>
                <Group gap="xl">
                  <div><Text size="xs" c="dimmed">예수금</Text><Text fw={600} size="sm">{formatKRW(a.cash)}</Text></div>
                  <div><Text size="xs" c="dimmed">가용 예수금</Text><Text fw={600} size="sm">{formatKRW(a.available)}</Text></div>
                </Group>
              </Paper>
            )
          })}
        </SimpleGrid>
      </Area>

      <SimpleGrid cols={{ base: 2, sm: 3, xl: 7 }} spacing="sm">
        <Kpi label="총자산" value={formatKRW(ap.totalEquity)} />
        <Kpi label="초기 자본" value={formatKRW(ap.initialCapital)} />
        <Kpi label="예수금" value={formatKRW(acc.cash)} />
        <Kpi label="가용 예수금" value={formatKRW(acc.available)} />
        <Kpi label="평가금액" value={formatKRW(ap.marketValue)} />
        <Kpi label="미실현 손익" value={<Delta value={ap.unrealizedPnl} text={formatSignedKRW(ap.unrealizedPnl)} />} subValue={ap.unrealizedPnl} />
        <Kpi label="실현 손익" value={<Delta value={ap.realizedPnl} text={formatSignedKRW(ap.realizedPnl)} />} sub={`누적 수익률 ${formatChangeRate(ap.totalReturn)}`} subValue={ap.totalReturn} />
      </SimpleGrid>

      <Area
        title={`포지션 (${rows.length}종목)`} flush emptyText="보유 포지션이 없습니다" onRetry={() => setDemo('ready')}
        extra={
          <Group gap="xs">
            <TextInput size="xs" placeholder="종목명·코드 검색" leftSection={<IconSearch size={14} />} value={q} onChange={(e) => setQ(e.currentTarget.value)} w={170} aria-label="종목 검색" />
            <SegmentedControl data={MARKETS} value={market} onChange={setMarket} />
            <ActionIcon variant="default" onClick={refresh} disabled={refreshing} aria-label="포지션 새로고침">{refreshing ? <Loader size={14} /> : <IconRefresh size={16} />}</ActionIcon>
          </Group>
        }
      >
        {sorted.length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">조건에 맞는 포지션이 없습니다</Text> : (
          <Table.ScrollContainer minWidth={1100} h={360}>
            <Table>
              <Table.Thead><Table.Tr>
                <SortTh label="종목" k="name" align="left" {...th} />
                <SortTh label="시장" k="market" align="center" {...th} />
                <SortTh label="수량" k="qty" {...th} />
                <SortTh label="평균단가" k="avgPrice" {...th} />
                <SortTh label="현재가" k="price" {...th} />
                <SortTh label="평가금액" k="marketValue" {...th} />
                <SortTh label="미실현 손익" k="pnl" {...th} />
                <SortTh label="수익률" k="pnlRate" {...th} />
                <SortTh label="비중" k="weight" {...th} />
                <SortTh label="당일손익" k="dayPnl" {...th} />
                <Table.Th ta="center">가격소스</Table.Th>
                <Table.Th ta="center">작업</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {sorted.map((p) => (
                  <Table.Tr key={p.code} onClick={() => setSel(p.code)} bg={p.code === sel ? 'var(--mantine-color-indigo-light)' : undefined} style={{ cursor: 'pointer' }}>
                    <Table.Td><Text size="xs" fw={600}>{p.name}</Text><Text size="xs" c="dimmed">{p.code}</Text></Table.Td>
                    <Table.Td ta="center">{p.market}</Table.Td>
                    <Table.Td ta="right">{formatQty(p.qty)}</Table.Td>
                    <Table.Td ta="right">{formatKRW(p.avgPrice)}</Table.Td>
                    <Table.Td ta="right">{p.price > 0 ? formatKRW(p.price) : '-'}</Table.Td>
                    <Table.Td ta="right">{formatKRW(p.marketValue)}</Table.Td>
                    <Table.Td ta="right"><Delta value={p.pnl} text={formatSignedKRW(p.pnl)} /></Table.Td>
                    <Table.Td ta="right"><Delta value={p.pnlRate} text={formatChangeRate(p.pnlRate)} /></Table.Td>
                    <Table.Td ta="right">{formatPercent(p.weight)}</Table.Td>
                    <Table.Td ta="right"><Delta value={p.dayPnl} text={formatSignedKRW(p.dayPnl)} /></Table.Td>
                    <Table.Td ta="center"><Badge color={SOURCE_COLOR[p.priceSource]} size="xs">{p.priceSource}</Badge></Table.Td>
                    <Table.Td ta="center"><Button size="compact-xs" variant="light" onClick={(e) => { e.stopPropagation(); go('order', p.code) }}>주문</Button></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
              <Table.Tfoot>
                <Table.Tr style={TOTAL_ROW_STYLE}>
                  <Table.Td colSpan={5}>합계</Table.Td>
                  <Table.Td ta="right">{formatKRW(tot.v)}</Table.Td>
                  <Table.Td ta="right"><Delta value={tot.pnl} text={formatSignedKRW(tot.pnl)} /></Table.Td>
                  <Table.Td ta="right"><Delta value={tot.pnl} text={formatChangeRate(tot.cost ? (tot.pnl / tot.cost) * 100 : 0)} /></Table.Td>
                  <Table.Td />
                  <Table.Td ta="right"><Delta value={tot.day} text={formatSignedKRW(tot.day)} /></Table.Td>
                  <Table.Td colSpan={2} />
                </Table.Tr>
              </Table.Tfoot>
            </Table>
          </Table.ScrollContainer>
        )}
      </Area>

      <Area title="포지션 상세" emptyText="포지션이 없습니다">
        {!cur ? <Text size="sm" c="dimmed" ta="center" py="md">표에서 포지션을 선택하세요</Text> : <Detail p={cur} accountId={accountId} />}
      </Area>
    </Stack>
  )
}

function Detail({ p, accountId }: { p: Position; accountId: string }) {
  const s = getStock(p.code)
  const sp = getSymbolPnl(accountId).find((x) => x.code === p.code)
  const items: [string, React.ReactNode][] = [
    ['매입금액', formatKRW(p.costBasis)], ['평가금액', formatKRW(p.marketValue)],
    ['미실현 손익', <Delta key="a" value={p.pnl} text={formatSignedKRW(p.pnl)} />],
    ['실현 손익(해당 종목)', sp ? <Delta key="r" value={sp.realizedPnl} text={formatSignedKRW(sp.realizedPnl)} /> : '-'],
    ['전략 자동 체결 비중', sp ? formatPercent(sp.strategyShare) : '-'],
  ]
  return (
    <Group align="flex-start" gap="xl" wrap="wrap">
      <RingProgress size={84} thickness={10} sections={[{ value: Math.min(p.weight, 100), color: 'indigo' }]} label={<Text ta="center" size="xs" fw={700}>{formatPercent(p.weight, 1)}</Text>} />
      <SimpleGrid cols={{ base: 2, sm: 5 }} spacing="lg" style={{ flex: 1, minWidth: 280 }}>
        {items.map(([k, v]) => <div key={k}><Text size="xs" c="dimmed">{k}</Text><Text size="sm" fw={600}>{v}</Text></div>)}
      </SimpleGrid>
      <div style={{ minWidth: 240 }}>
        <Group justify="space-between"><Text size="xs" c="dimmed">52주 저 {formatKRW(s.low52)}</Text><Text size="xs" c="dimmed">고 {formatKRW(s.high52)}</Text></Group>
        <RangeBar low={s.low52} high={s.high52} price={s.price} />
        <Text size="xs" c="dimmed" mt={2}>{p.name} 현재가 {formatKRW(s.price)} · 수익률 {formatChangeRate(p.pnlRate)}</Text>
      </div>
    </Group>
  )
}
