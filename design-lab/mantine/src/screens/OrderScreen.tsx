import { useMemo, useState } from 'react'
import {
  Alert, Badge, Box, Button, Divider, Group, List, Loader, Modal, NumberInput, Paper, Popover, Progress, ScrollArea, SegmentedControl,
  Select, SimpleGrid, Stack, Table, Text, ThemeIcon,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconRobot } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { Area, Delta, RangeBar, SideBadge, SortTh, SourceBadge, StatusBadge } from '../ui'
import { sideColor, sideLabel, useSort } from '../uiUtil'
import {
  ACCOUNTS, estimateOrder, getOrderBook, getRecentTicks, getStock, ORDERS, POSITIONS, STOCKS, tickSizeOf,
  type Order, type OrderCondition, type OrderType, type Side,
} from '../shared/data'
import { formatChangeRate, formatDateTime, formatInt, formatKRW, formatQty, formatVolume, formatKRWCompact } from '../shared/format'

const CONDITIONS: OrderCondition[] = ['DAY', 'GTC', 'IOC', 'FOK']
const RATIOS = [10, 25, 50, 100]
const SUBMIT_MS = 900
const AUTO = '5초 자동 갱신'
const GET: Record<string, (o: Order) => number | string> = { createdAt: (o) => o.createdAt, name: (o) => o.name, status: (o) => o.status }
const SRC_FILTER = [{ value: 'ALL', label: '전체' }, { value: 'MANUAL', label: '수동' }, { value: 'STRATEGY', label: '전략 자동' }]

export default function OrderScreen() {
  const { code, setCode, accountId, demo } = useApp()
  const stock = getStock(code)
  const [picked, setPicked] = useState<{ code: string; value: number | string } | null>(null)
  const price = picked?.code === code ? picked.value : stock.price
  const setPrice = (value: number | string) => setPicked({ code, value })

  return (
    <Stack gap="sm">
      <StockHeader code={code} onChange={setCode} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.9fr)]">
        <OrderBook code={code} onPick={(p) => setPrice(p)} />
        <OrderForm key={`${accountId}-${code}`} code={code} price={price} setPrice={setPrice} demo={demo} />
        <Ticks code={code} />
      </div>
      <OpenOrders accountId={accountId} />
    </Stack>
  )
}

function StockHeader({ code, onChange }: { code: string; onChange: (c: string) => void }) {
  const { strategies } = useApp()
  const s = getStock(code)
  const running = strategies.filter((x) => x.approval === 'OPERATING' && x.universe.includes(code))
  const stats: [string, string][] = [
    ['시가', formatKRW(s.open)], ['고가', formatKRW(s.dayHigh)], ['저가', formatKRW(s.dayLow)], ['거래량', formatVolume(s.volume)],
    ['거래대금', formatKRWCompact(s.tradeAmount)], ['52주 최고', formatKRW(s.high52)], ['52주 최저', formatKRW(s.low52)], ['베타', s.beta.toFixed(2)],
  ]
  return (
    <Area title="종목" emptyText="종목 정보가 없습니다" skeleton={3}
      extra={<Select searchable aria-label="종목 선택" w={220} size="xs" allowDeselect={false} value={code} onChange={(v) => v && onChange(v)} nothingFoundMessage="검색 결과가 없습니다"
        data={STOCKS.map((x) => ({ value: x.code, label: `${x.name} (${x.code})` }))} />}>
      <Group align="flex-end" gap="xl" wrap="wrap">
        <div>
          <Group gap={6}><Text fw={700} size="lg">{s.name}</Text><Text size="sm" c="dimmed">{s.code}</Text><Badge color="gray" size="sm">{s.market}</Badge><Badge color="indigo" size="sm">{s.sector}</Badge></Group>
          <Group gap="sm" align="baseline">
            <Text fz={30} fw={800} lh={1.1}><Delta value={s.change} text={formatKRW(s.price)} /></Text>
            <Text size="sm"><Delta value={s.change} text={`${s.change > 0 ? '▲ +' : s.change < 0 ? '▼ ' : ''}${formatInt(s.change).replace(/^[+-]/, (m) => (m === '-' ? '-' : ''))}원`} /></Text>
            <Text size="sm" fw={700}><Delta value={s.changeRate} text={formatChangeRate(s.changeRate)} /></Text>
          </Group>
        </div>
        <SimpleGrid cols={{ base: 2, sm: 4, lg: 8 }} spacing="md" style={{ flex: 1, minWidth: 280 }}>
          {stats.map(([k, v]) => <div key={k}><Text size="xs" c="dimmed">{k}</Text><Text size="xs" fw={600}>{v}</Text></div>)}
        </SimpleGrid>
        <Box w={220}>
          <Text size="xs" c="dimmed" mb={2}>52주 범위 내 현재가 위치</Text>
          <RangeBar low={s.low52} high={s.high52} price={s.price} />
        </Box>
      </Group>
      {running.length > 0 && (
        <Group gap={6} mt="sm">
          <IconRobot size={14} />
          <Text size="xs">이 종목을 운영 중인 전략: {running.map((x) => x.name).join(', ')}(전략 자동 주문 발생 가능)</Text>
        </Group>
      )}
    </Area>
  )
}

function OrderBook({ code, onPick }: { code: string; onPick: (p: number) => void }) {
  const ob = getOrderBook(code)
  const s = getStock(code)
  const max = Math.max(1, ...ob.asks.map((l) => l.qty), ...ob.bids.map((l) => l.qty))
  const total = ob.totalAskQty + ob.totalBidQty
  const bidPct = total === 0 ? 50 : Math.round((ob.totalBidQty / total) * 100)
  const row = (side: Side, l: { price: number; qty: number }) => (
    <Table.Tr key={`${side}${l.price}`} onClick={() => onPick(l.price)} style={{ cursor: 'pointer' }}>
      <Table.Td ta="right" fw={600} c={sideColor(side)}>{formatInt(l.price)}</Table.Td>
      <Table.Td ta="right">{formatInt(l.qty)}</Table.Td>
      <Table.Td w="38%"><Progress value={(l.qty / max) * 100} color={side === 'SELL' ? 'blue' : 'red'} size="sm" /></Table.Td>
    </Table.Tr>
  )
  return (
    <Area title="10단계 호가" note={AUTO} flush emptyText="호가 정보 없음" skeleton={10}>
      {ob.asks.length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">호가 정보 없음</Text> : (
        <>
          <Table>
            <Table.Thead><Table.Tr><Table.Th ta="right">호가</Table.Th><Table.Th ta="right">잔량</Table.Th><Table.Th>잔량 막대</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              <Table.Tr><Table.Td colSpan={3} py={2}><Badge color="blue" size="xs">매도 10호가</Badge></Table.Td></Table.Tr>
              {[...ob.asks].reverse().map((l) => row('SELL', l))}
              <Table.Tr style={{ background: 'var(--mantine-color-default-hover)' }}>
                <Table.Td colSpan={3}><Group justify="space-between"><Text size="sm" fw={800}>현재가 {formatKRW(s.price)}</Text><Text size="xs" c="dimmed">스프레드 {formatKRW(ob.spread)}</Text></Group></Table.Td>
              </Table.Tr>
              <Table.Tr><Table.Td colSpan={3} py={2}><Badge color="red" size="xs">매수 10호가</Badge></Table.Td></Table.Tr>
              {ob.bids.map((l) => row('BUY', l))}
            </Table.Tbody>
          </Table>
          <Box p="sm">
            <Group justify="space-between" mb={4}>
              <Text size="xs" c="blue.6">총 매도잔량 {formatInt(ob.totalAskQty)}</Text>
              <Text size="xs" c="red.6">총 매수잔량 {formatInt(ob.totalBidQty)}</Text>
            </Group>
            <Progress.Root size="md"><Progress.Section value={100 - bidPct} color="blue" /><Progress.Section value={bidPct} color="red" /></Progress.Root>
            <Group justify="space-between" mt={4}><Text size="xs" c="dimmed">매도 {100 - bidPct}%</Text><Text size="xs" c="dimmed">매수 {bidPct}%</Text></Group>
          </Box>
        </>
      )}
    </Area>
  )
}

function Ticks({ code }: { code: string }) {
  const ticks = getRecentTicks(code, 30)
  return (
    <Area title="최근 체결 틱" note={AUTO} flush emptyText="체결 틱이 없습니다" skeleton={8}>
      <ScrollArea h={520}>
        <Table>
          <Table.Thead><Table.Tr><Table.Th>시각</Table.Th><Table.Th ta="right">체결가</Table.Th><Table.Th ta="right">수량</Table.Th><Table.Th ta="center">구분</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>
            {ticks.map((t, i) => (
              <Table.Tr key={i}>
                <Table.Td>{t.time}</Table.Td>
                <Table.Td ta="right" c={sideColor(t.side)} fw={600}>{formatInt(t.price)}</Table.Td>
                <Table.Td ta="right">{formatInt(t.qty)}</Table.Td>
                <Table.Td ta="center"><SideBadge side={t.side} /></Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Area>
  )
}

function OrderForm({ code, price, setPrice, demo }: { code: string; price: number | string; setPrice: (v: number | string) => void; demo: string }) {
  const { accountId } = useApp()
  const acc = ACCOUNTS.find((a) => a.id === accountId) ?? ACCOUNTS[0]
  const s = getStock(code)
  const [side, setSide] = useState<Side>('BUY')
  const [type, setType] = useState<OrderType>('LIMIT')
  const [cond, setCond] = useState<OrderCondition>('DAY')
  const [qty, setQty] = useState<number | string>(1)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverErr, setServerErr] = useState<string | null>(null)

  const qn = Number(qty) || 0
  const pn = type === 'LIMIT' ? Number(price) || 0 : null
  const held = POSITIONS.find((p) => p.accountId === accountId && p.code === code)?.qty ?? 0
  const est = estimateOrder({ accountId, code, side, type, price: pn, qty: qn })
  const maxQty = side === 'BUY' ? est.maxBuyQty : held
  const qtyErr = qn < 1 ? '수량은 1 이상이어야 합니다' : null
  const priceErr = type === 'LIMIT' && (pn === null || pn <= 0 ? '가격은 0보다 커야 합니다' : pn % tickSizeOf(pn) !== 0 ? `호가단위(${tickSizeOf(pn)}원)에 맞지 않습니다` : null)
  const invalid = Boolean(qtyErr || priceErr)
  const color = sideColor(side).split('.')[0]
  const tick = tickSizeOf(Number(price) || s.price)

  const submit = () => {
    setConfirm(false); setBusy(true); setServerErr(null)
    window.setTimeout(() => {
      setBusy(false)
      if (demo === 'error') { setServerErr('주문 서버가 응답하지 않습니다. 잠시 후 다시 시도해 주세요. (E-503)'); return }
      notifications.show({ color: 'teal', icon: <IconCheck size={16} />, title: '주문 접수', message: `${s.name} ${sideLabel(side)} ${formatQty(qn)} 주문이 접수되었습니다.` })
    }, SUBMIT_MS)
  }
  const reset = () => { setSide('BUY'); setType('LIMIT'); setCond('DAY'); setQty(1); setPrice(s.price); setServerErr(null) }

  return (
    <Area title="주문" emptyText="" skeleton={8}>
      <Stack gap="sm">
        {serverErr && <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />} title="주문 실패" withCloseButton onClose={() => setServerErr(null)}>{serverErr}</Alert>}
        <Group justify="space-between" wrap="nowrap">
          <Group gap={6}><Text size="xs" c="dimmed">주문 출처:</Text><Badge color="gray" size="md">수동</Badge></Group>
        </Group>
        <Text size="xs" c="dimmed">이 폼에서 만든 주문은 항상 수동입니다. 전략 자동 주문은 폼에서 만들 수 없고 미체결 표·거래 내역에서만 확인합니다.</Text>
        <SegmentedControl fullWidth color={color} value={side} onChange={(v) => setSide(v as Side)} size="sm"
          data={[{ value: 'BUY', label: '매수' }, { value: 'SELL', label: '매도' }]} />
        <Group grow align="flex-start">
          <div><Text size="xs" c="dimmed" mb={2}>주문 유형</Text>
            <SegmentedControl fullWidth value={type} onChange={(v) => setType(v as OrderType)} data={[{ value: 'MARKET', label: '시장가' }, { value: 'LIMIT', label: '지정가' }]} /></div>
          <div><Text size="xs" c="dimmed" mb={2}>주문 조건</Text>
            <SegmentedControl fullWidth value={cond} onChange={(v) => setCond(v as OrderCondition)} data={CONDITIONS} /></div>
        </Group>
        {type === 'LIMIT' ? (
          <NumberInput label="가격" size="xs" value={price} onChange={setPrice} step={tick} min={0} thousandSeparator="," suffix="원" allowDecimal={false}
            error={priceErr} />
        ) : (
          <NumberInput label="가격" size="xs" value="" placeholder="시장가" disabled />
        )}
        <div>
          <NumberInput label="수량" size="xs" value={qty} onChange={setQty} min={0} thousandSeparator="," suffix="주" allowDecimal={false} error={qtyErr} />
          <Group gap={4} mt={4}>
            {RATIOS.map((r) => (
              <Button key={r} size="compact-xs" variant="default" onClick={() => setQty(Math.max(0, Math.floor((maxQty * r) / 100)))}>{r}%</Button>
            ))}
          </Group>
        </div>
        <Paper p="xs" bg="var(--mantine-color-default-hover)" withBorder={false}>
          <Stack gap={2}>
            <Row k={side === 'BUY' ? '주문가능수량' : '보유수량'} v={formatQty(maxQty)} />
            <Row k="가용 예수금" v={formatKRW(acc.available)} />
            <Divider my={4} />
            <Row k="예상 주문금액" v={formatKRW(est.amount)} />
            <Row k="수수료" v={formatKRW(est.fee)} />
            {side === 'SELL' && <Row k="거래세" v={formatKRW(est.tax)} />}
            <Row k={side === 'BUY' ? '총액 (금액+수수료)' : '총액 (금액-수수료-세금)'} v={formatKRW(est.total)} bold />
          </Stack>
        </Paper>
        <Group gap="xs">
          <Button flex={1} size="sm" color={color} disabled={invalid || busy} onClick={() => setConfirm(true)} leftSection={busy ? <Loader size={14} color="white" /> : undefined}>
            {busy ? '주문 제출 중…' : side === 'BUY' ? '매수 주문' : '매도 주문'}
          </Button>
          {est.warnings.length > 0 && <Badge color="yellow" size="lg">경고 {est.warnings.length}</Badge>}
          <Button variant="default" size="sm" onClick={reset} disabled={busy}>초기화</Button>
        </Group>
        <Divider label="리스크 점검" labelPosition="left" />
        {est.warnings.length === 0 ? (
          <Group gap={6}><ThemeIcon color="teal" variant="light" size="sm"><IconCheck size={12} /></ThemeIcon><Text size="xs">검사 통과</Text></Group>
        ) : (
          <List size="xs" spacing={2} icon={<ThemeIcon color="yellow" variant="light" size="sm"><IconAlertTriangle size={12} /></ThemeIcon>}>
            {est.warnings.map((w) => <List.Item key={w}>{w}</List.Item>)}
          </List>
        )}
      </Stack>
      <Modal opened={confirm} onClose={() => setConfirm(false)} title="주문 확인" centered size="sm">
        <Stack gap={4}>
          <Row k="종목" v={`${s.name} (${s.code})`} /><Row k="방향" v={sideLabel(side)} /><Row k="유형 / 조건" v={`${type === 'LIMIT' ? '지정가' : '시장가'} / ${cond}`} />
          <Row k="수량" v={formatQty(qn)} /><Row k="가격" v={type === 'LIMIT' ? formatKRW(pn ?? 0) : '시장가'} /><Row k="총액" v={formatKRW(est.total)} bold />
        </Stack>
        <Group justify="flex-end" mt="md"><Button variant="default" onClick={() => setConfirm(false)}>취소</Button><Button color={color} onClick={submit}>확인</Button></Group>
      </Modal>
    </Area>
  )
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <Group justify="space-between"><Text size="xs" c="dimmed">{k}</Text><Text size="xs" fw={bold ? 800 : 600}>{v}</Text></Group>
}

function OpenOrders({ accountId }: { accountId: string }) {
  const [gone, setGone] = useState<string[]>([])
  const [busy, setBusy] = useState<string[]>([])
  const [target, setTarget] = useState<Order | null>(null)
  const [src, setSrc] = useState('ALL')
  const base = useMemo(() => ORDERS.filter((o) => o.accountId === accountId && (o.status === 'PENDING' || o.status === 'PARTIAL') && !gone.includes(o.id)
    && (src === 'ALL' || (o.source ?? 'MANUAL') === src)), [accountId, gone, src])
  const { sorted, key, dir, toggle } = useSort(base, 'createdAt', 'desc', GET)
  const th = { sortKey: key, dir, onSort: toggle }

  const cancel = (o: Order) => {
    setTarget(null); setBusy((b) => [...b, o.id])
    window.setTimeout(() => {
      setGone((g) => [...g, o.id]); setBusy((b) => b.filter((x) => x !== o.id))
      notifications.show({ color: 'gray', title: '주문 취소', message: `${o.id} 주문이 취소되었습니다.` })
    }, SUBMIT_MS)
  }
  return (
    <Area title={`미체결 주문 · 미체결 ${sorted.length}건`} note={AUTO} flush emptyText="미체결 주문이 없습니다" skeleton={4}
      extra={<Group gap="xs"><Text size="xs" c="dimmed">출처</Text><SegmentedControl value={src} onChange={setSrc} data={SRC_FILTER} /></Group>}>
      {sorted.length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">미체결 주문이 없습니다</Text> : (
        <Table.ScrollContainer minWidth={1200}>
          <Table>
            <Table.Thead><Table.Tr>
              <Table.Th>주문번호</Table.Th><SortTh label="종목" k="name" align="left" {...th} />
              <Table.Th ta="center">구분</Table.Th><Table.Th ta="center">출처</Table.Th><Table.Th>전략명</Table.Th><Table.Th ta="center">유형/조건</Table.Th>
              <Table.Th ta="right">수량</Table.Th><Table.Th ta="right">체결수량</Table.Th><Table.Th ta="right">지정가</Table.Th>
              <SortTh label="상태" k="status" align="center" {...th} /><SortTh label="주문시각" k="createdAt" align="left" {...th} />
              <Table.Th ta="center">작업</Table.Th>
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {sorted.map((o) => {
                const b = busy.includes(o.id)
                return (
                  <Table.Tr key={o.id} opacity={b ? 0.45 : 1}>
                    <Table.Td>{o.id}</Table.Td>
                    <Table.Td>{o.name}</Table.Td>
                    <Table.Td ta="center"><SideBadge side={o.side} /></Table.Td>
                    <Table.Td ta="center"><SourceBadge source={o.source} /></Table.Td>
                    <Table.Td>{o.source === 'STRATEGY' ? o.strategyName : '-'}</Table.Td>
                    <Table.Td ta="center">{o.type === 'LIMIT' ? '지정가' : '시장가'}/{o.condition}</Table.Td>
                    <Table.Td ta="right">{formatInt(o.qty)}</Table.Td>
                    <Table.Td ta="right">{formatInt(o.filledQty)}</Table.Td>
                    <Table.Td ta="right">{o.limitPrice === null ? '-' : formatKRW(o.limitPrice)}</Table.Td>
                    <Table.Td ta="center"><StatusBadge status={o.status} /></Table.Td>
                    <Table.Td>{formatDateTime(o.createdAt)}</Table.Td>
                    <Table.Td ta="center">
                      <Group gap={4} justify="center" wrap="nowrap">
                        <Amend order={o} disabled={b} />
                        <Button size="compact-xs" color="gray" variant="default" disabled={b} loading={b} onClick={() => setTarget(o)}>취소</Button>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <Modal opened={!!target} onClose={() => setTarget(null)} title="주문 취소 확인" centered size="sm">
        <Text size="sm">{target?.id} · {target?.name} {target && sideLabel(target.side)} 주문을 취소할까요?</Text>
        {target?.source === 'STRATEGY' && <Alert color="yellow" variant="light" mt="sm" icon={<IconAlertTriangle size={16} />}>전략이 같은 signal로 다시 주문할 수 있습니다</Alert>}
        <Group justify="flex-end" mt="md"><Button variant="default" onClick={() => setTarget(null)}>닫기</Button><Button color="red" onClick={() => target && cancel(target)}>주문 취소</Button></Group>
      </Modal>
    </Area>
  )
}

function Amend({ order, disabled }: { order: Order; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const [p, setP] = useState<number | string>(order.limitPrice ?? 0)
  const [q, setQ] = useState<number | string>(order.qty)
  return (
    <Popover opened={open} onChange={setOpen} position="bottom-end" withArrow shadow="md" trapFocus>
      <Popover.Target><Button size="compact-xs" variant="light" disabled={disabled} onClick={() => setOpen((o) => !o)}>정정</Button></Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs" w={200}>
          <NumberInput label="가격" size="xs" value={p} onChange={setP} step={tickSizeOf(Number(p) || 1)} thousandSeparator="," />
          <NumberInput label="수량" size="xs" value={q} onChange={setQ} min={order.filledQty + 1} />
          <Button size="xs" onClick={() => { setOpen(false); notifications.show({ title: '정정 접수', message: `${order.id} 정정이 접수되었습니다.` }) }}>정정 확인</Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}
