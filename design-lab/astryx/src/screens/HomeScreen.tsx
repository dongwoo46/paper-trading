import { useMemo, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { ClickableCard } from '@astryxdesign/core/ClickableCard'
import { Grid } from '@astryxdesign/core/Grid'
import { List, ListItem } from '@astryxdesign/core/List'
import { Section } from '@astryxdesign/core/Section'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { INDEX_SCALE, MARKET_INDICES, getEquitySeries, getHomeSummary, type Order } from '../shared/data'
import { ORDER_STATUS_LABEL, formatChangeRate, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatQty, formatSignedKRW } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, ConnDot, KpiCard, Num, OrderSourceToken, SideToken, ToneText } from '../ui/common'
import { HoverLine, Legend, LineChart, type LineHover, type LineSpec } from '../ui/charts'
import { asRows, type Row } from '../ui/table'

const idx = (n: number) => (n / INDEX_SCALE).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const idxSigned = (n: number) => `${n > 0 ? '+' : ''}${idx(n)}`

export function HomeScreen() {
  const { accountId, nav, refreshTick, notifications, openNotifications, strategies } = useApp()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sum = useMemo(() => getHomeSummary(), [refreshTick])
  const [range, setRange] = useState('90')
  const [hover, setHover] = useState<LineHover | null>(null)
  const series = useMemo(() => getEquitySeries(accountId).slice(-Number(range)), [accountId, range])
  const lines = useMemo<LineSpec[]>(
    () => [
      { id: 'eq', name: '평가금액', color: '--color-data-categorical-blue', scale: 'right', data: series.map((p) => ({ time: p.date, value: p.equity })), format: formatInt },
      { id: 'kp', name: 'KOSPI 누적수익률', color: '--color-data-categorical-orange', scale: 'left', data: series.map((p) => ({ time: p.date, value: p.kospiCumReturn })), format: (v) => formatChangeRate(v) },
    ],
    [series],
  )
  const eng = {
    total: strategies.length,
    running: strategies.filter((s) => s.engine === 'RUNNING').length,
    paused: strategies.filter((s) => s.engine === 'PAUSED').length,
    stopped: strategies.filter((s) => s.engine === 'STOPPED').length,
    notDeployed: strategies.filter((s) => s.engine === 'NOT_DEPLOYED').length,
  }
  const pending = strategies.filter((s) => s.approval === 'PENDING_APPROVAL').length
  const validating = strategies.filter((s) => s.approval === 'VALIDATING').length
  const goEngine = (engine: string) => nav('strategy', { engine })

  return (
    <VStack gap={4} padding={4}>
      <Section padding={3}>
        <Grid columns={{ minWidth: 200 }} gap={4}>
          {MARKET_INDICES.map((m) => (
            <VStack key={m.name} gap={0.5}>
              <Text type="supporting">{m.name}</Text>
              <HStack gap={2} vAlign="end" wrap="wrap">
                <Text weight="semibold" type="large"><span className="tabular-nums">{idx(m.value)}</span></Text>
                <ToneText value={m.change} type="supporting">{idxSigned(m.change)} ({formatChangeRate(m.changeRate)})</ToneText>
              </HStack>
            </VStack>
          ))}
        </Grid>
      </Section>

      <Area title="핵심 지표" rows={2}>
        <Grid columns={{ minWidth: 190 }} gap={3}>
          <KpiCard label="총자산" value={formatKRW(sum.totalEquity)} onClick={() => nav('portfolio')} />
          <KpiCard label="오늘 손익" value={formatSignedKRW(sum.dayPnl)} sub={formatChangeRate(sum.dayPnlRate)} subValue={sum.dayPnl} />
          <KpiCard label="누적 손익" value={formatSignedKRW(sum.totalPnl)} sub={formatChangeRate(sum.totalPnlRate)} subValue={sum.totalPnl} />
          <KpiCard label="예수금" value={formatKRW(sum.cash)} sub={`현금 비중 ${formatPercent(sum.cashRatio)}`} />
          <KpiCard label="미체결 주문" value={`${sum.openOrderCount}건`} onClick={() => nav('order')} />
          <KpiCard label="오늘 체결" value={`${sum.todayExecutionCount}건`} />
        </Grid>
      </Area>

      <div className="grid grid-cols-3 gap-4 max-xl:grid-cols-1">
        <Area title="전략 엔진 상태" subtitle={`전체 ${eng.total}개`} rows={3}>
          <Grid columns={2} gap={2}>
            {([['실행 중', eng.running, 'RUNNING'], ['일시정지', eng.paused, 'PAUSED'], ['중지', eng.stopped, 'STOPPED'], ['미배포', eng.notDeployed, 'NOT_DEPLOYED']] as const).map(([label, n, key]) => (
              <ClickableCard key={key} label={`${label} ${n}개`} onClick={() => goEngine(key)} padding={3} variant="muted">
                <VStack gap={0.5}><Text type="supporting">{label}</Text><Text size="xl" weight="semibold"><span className="tabular-nums">{n}</span></Text></VStack>
              </ClickableCard>
            ))}
          </Grid>
        </Area>
        <Area title="승인 대기" rows={3}>
          <VStack gap={2}>
            <HStack gap={4}>
              <VStack gap={0.5}><Text type="supporting">승인대기</Text><Text size="xl" weight="semibold">{pending}건</Text></VStack>
              <VStack gap={0.5}><Text type="supporting">검증중</Text><Text size="xl" weight="semibold">{validating}건</Text></VStack>
            </HStack>
            <Text type="supporting">승인 전에는 주문이 생성되지 않습니다</Text>
            <HStack><Button label="검토하러 가기" variant="primary" onClick={() => nav('research')} /></HStack>
          </VStack>
        </Area>
        <Area title="시장 데이터 수집" rows={3}>
          <VStack gap={2}>
            {sum.collector.map((c) => (
              <ClickableCard key={c.id} label={`${c.name} 수집 상태`} onClick={() => nav('collector')} padding={3} variant="muted">
                <HStack hAlign="between" vAlign="center"><Text weight="medium">{c.name}</Text><HStack gap={3}><ConnDot status={c.status} /><Text type="supporting">WebSocket 지연 <span className="tabular-nums">{formatMs(c.wsLatencyMs)}</span></Text></HStack></HStack>
              </ClickableCard>
            ))}
          </VStack>
        </Area>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-4 max-xl:grid-cols-1">
        <Area title="자산 추이" rows={6} extra={
          <SegmentedControl size="sm" label="기간" value={range} onChange={setRange}>
            <SegmentedControlItem value="5" label="1주" />
            <SegmentedControlItem value="22" label="1개월" />
            <SegmentedControlItem value="90" label="3개월" />
          </SegmentedControl>
        }>
          <VStack gap={2}>
            <HStack hAlign="between" wrap="wrap" gap={2}>
              <Legend items={[{ name: '평가금액(우)', token: '--color-data-categorical-blue' }, { name: 'KOSPI 누적수익률(좌)', token: '--color-data-categorical-orange' }]} />
              <HoverLine hover={hover} />
            </HStack>
            <LineChart lines={lines} height={280} onHover={setHover} />
          </VStack>
        </Area>
        <Area title="알림" subtitle="최근 4건" rows={4} padded={false} extra={<Button size="sm" variant="ghost" label="전체 보기" onClick={openNotifications} />} isEmpty={notifications.length === 0} emptyText="새 알림이 없습니다">
          <List hasDividers density="compact">
            {notifications.slice(0, 4).map((n) => (
              <ListItem key={n.id} label={n.title} description={formatDateTime(n.at)} startContent={<StatusDot variant={n.level === 'ERROR' ? 'error' : n.level === 'WARN' ? 'warning' : 'accent'} label={n.level} />} />
            ))}
          </List>
        </Area>
      </div>

      <Area title="최근 자동 주문" subtitle="전략이 만든 주문 5건" rows={5} padded={false} isEmpty={sum.recentAutoOrders.length === 0} emptyText="전략이 만든 주문이 없습니다">
        <Table<Row<Order>>
          density="compact"
          data={asRows(sum.recentAutoOrders)}
          idKey="id"
          columns={[
            { key: 'createdAt', header: '시각', renderCell: (r) => formatDateTime(r.createdAt) },
            { key: 'strategyName', header: '전략명', renderCell: (r) => <HStack gap={1}><OrderSourceToken source={r.source} /><Text>{r.strategyName}</Text></HStack> },
            { key: 'name', header: '종목' },
            { key: 'side', header: '구분', align: 'center', renderCell: (r) => <SideToken side={r.side} /> },
            { key: 'qty', header: '수량', align: 'end', renderCell: (r) => <Num>{formatQty(r.qty)}</Num> },
            { key: 'status', header: '상태', align: 'center', renderCell: (r) => ORDER_STATUS_LABEL[r.status] },
          ]}
        />
      </Area>
    </VStack>
  )
}
