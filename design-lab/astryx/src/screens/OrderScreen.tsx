import { useEffect, useMemo, useState } from 'react'
import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Divider } from '@astryxdesign/core/Divider'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { NumberInput } from '@astryxdesign/core/NumberInput'
import { Popover } from '@astryxdesign/core/Popover'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Table } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Token } from '@astryxdesign/core/Token'
import { useToast } from '@astryxdesign/core/Toast'
import { Heading } from '@astryxdesign/core/Heading'
import {
  ACCOUNTS,
  ORDERS,
  POSITIONS,
  STOCKS,
  estimateOrder,
  getOrderBook,
  getRecentTicks,
  getStock,
  type Order,
  type OrderCondition,
  type OrderType,
  type Side,
  type Tick,
} from '../shared/data'
import {
  formatChangeRate,
  formatDateTime,
  formatInt,
  formatKRW,
  formatQty,
  formatSignedInt,
  formatVolume,
} from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, Num, OrderSourceToken, RangeBar, SideToken, StatusLabel, ToneText } from '../ui/common'
import { asRows, useSort, type Row } from '../ui/table'

interface BookRow extends Record<string, unknown> {
  kind: 'ask' | 'bid' | 'mid'
  price: number
  qty: number
  key: string
}

export function OrderScreen() {
  const { accountId, params, demo, strategies } = useApp()
  const showToast = useToast()
  const [code, setCode] = useState(params.code ?? '005930')
  useEffect(() => {
    if (params.code) setCode(params.code)
  }, [params.code])
  const stock = getStock(code)
  const book = useMemo(() => getOrderBook(code), [code])
  const ticks = useMemo(() => getRecentTicks(code, 30), [code])
  const operating = strategies.filter((x) => x.approval === 'OPERATING' && x.engine === 'RUNNING' && x.universe.includes(code))
  const [srcFilter, setSrcFilter] = useState('ALL')
  const holding = POSITIONS.find((p) => p.accountId === accountId && p.code === code)
  const account = ACCOUNTS.find((a) => a.id === accountId)!

  const [side, setSide] = useState<Side>('BUY')
  const [type, setType] = useState<OrderType>('LIMIT')
  const [cond, setCond] = useState<OrderCondition>('DAY')
  const [price, setPrice] = useState<number>(stock.price)
  const [qty, setQty] = useState<number>(10)
  const [confirm, setConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  useEffect(() => setPrice(getStock(code).price), [code])

  const est = useMemo(() => estimateOrder({ accountId, code, side, type, price: type === 'LIMIT' ? price : null, qty: Math.max(0, qty) }), [accountId, code, side, type, price, qty])
  const maxQty = side === 'BUY' ? est.maxBuyQty : (holding?.qty ?? 0)
  const qtyError = !Number.isFinite(qty) || qty < 1 ? '수량은 1주 이상이어야 합니다' : undefined
  const priceError = type === 'LIMIT' ? (price <= 0 ? '가격은 0보다 커야 합니다' : price % stock.tickSize !== 0 ? `호가단위(${formatInt(stock.tickSize)}원)에 맞지 않습니다` : undefined) : undefined
  const invalid = Boolean(qtyError || priceError)
  const sideLabel = side === 'BUY' ? '매수' : '매도'

  const submit = () => {
    setConfirm(false)
    setSubmitting(true)
    setServerError(null)
    window.setTimeout(() => {
      setSubmitting(false)
      if (demo === 'error') {
        setServerError('주문 서버가 응답하지 않습니다 (ORDER_503). 잠시 후 다시 시도해 주세요.')
        return
      }
      showToast({ body: `${stock.name} ${sideLabel} ${formatQty(qty)} 주문이 접수되었습니다`, type: 'info' })
    }, 1200)
  }
  const reset = () => {
    setSide('BUY')
    setType('LIMIT')
    setCond('DAY')
    setPrice(stock.price)
    setQty(10)
    setServerError(null)
  }

  /* B 호가 */
  const maxBook = Math.max(...book.asks.map((l) => l.qty), ...book.bids.map((l) => l.qty), 1)
  const bookRows: BookRow[] = [
    ...[...book.asks].reverse().map((l) => ({ kind: 'ask' as const, price: l.price, qty: l.qty, key: `a${l.price}` })),
    { kind: 'mid' as const, price: stock.price, qty: 0, key: 'mid' },
    ...book.bids.map((l) => ({ kind: 'bid' as const, price: l.price, qty: l.qty, key: `b${l.price}` })),
  ]
  const bidShare = Math.round((book.totalBidQty * 100) / Math.max(1, book.totalBidQty + book.totalAskQty))

  /* E 미체결 */
  const [cancelled, setCancelled] = useState<Set<string>>(new Set())
  const [cancelling, setCancelling] = useState<Set<string>>(new Set())
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null)
  const [edits, setEdits] = useState<Record<string, { limitPrice: number; qty: number }>>({})
  const open = useMemo(
    () =>
      ORDERS.filter((o) => o.accountId === accountId && (o.status === 'PENDING' || o.status === 'PARTIAL') && !cancelled.has(o.id) && (srcFilter === 'ALL' || (o.source ?? 'MANUAL') === srcFilter)).map((o) => ({ ...o, ...(edits[o.id] ?? {}) })),
    [accountId, cancelled, edits, srcFilter],
  )
  const openSort = useSort<Order>('createdAt', 'descending', { name: (r) => r.name, status: (r) => r.status, createdAt: (r) => r.createdAt })
  const doCancel = (o: Order) => {
    setCancelTarget(null)
    setCancelling((s) => new Set(s).add(o.id))
    window.setTimeout(() => {
      setCancelled((s) => new Set(s).add(o.id))
      setCancelling((s) => {
        const n = new Set(s)
        n.delete(o.id)
        return n
      })
      showToast({ body: `주문 ${o.id} 이(가) 취소되었습니다`, type: 'info' })
    }, 900)
  }

  return (
    <VStack gap={4} padding={4}>
      <Area title="종목" rows={3} padded>
        <VStack gap={3}>
          <HStack gap={4} vAlign="end" wrap="wrap">
            <Selector
              label="종목 선택"
              hasSearch
              searchPlaceholder="종목명 또는 코드"
              value={code}
              onChange={(v: string) => setCode(v)}
              options={STOCKS.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }))}
              width={260}
            />
            <VStack gap={0.5}>
              <HStack gap={2} vAlign="center">
                <Heading level={3}>{stock.name}</Heading>
                <Text type="supporting">{stock.code}</Text>
                <Token size="sm" color="gray" label={stock.market} />
                <Text type="supporting">{stock.sector}</Text>
              </HStack>
              <HStack gap={3} vAlign="end">
                <Text type="display-2" weight="semibold">
                  <span className="tabular-nums">{formatInt(stock.price)}</span>
                </Text>
                <ToneText value={stock.change} type="large" weight="semibold">
                  {`${formatSignedInt(stock.change)} (${formatChangeRate(stock.changeRate)})`}
                </ToneText>
              </HStack>
            </VStack>
          </HStack>
          <MetadataList orientation="horizontal">
            <MetadataListItem label="시가">{formatInt(stock.open)}</MetadataListItem>
            <MetadataListItem label="고가">{formatInt(stock.dayHigh)}</MetadataListItem>
            <MetadataListItem label="저가">{formatInt(stock.dayLow)}</MetadataListItem>
            <MetadataListItem label="거래량">{formatVolume(stock.volume)}</MetadataListItem>
            <MetadataListItem label="거래대금">{formatInt(Math.round(stock.tradeAmount / 100_000_000))}억</MetadataListItem>
            <MetadataListItem label="52주 최고">{formatInt(stock.high52)}</MetadataListItem>
            <MetadataListItem label="52주 최저">{formatInt(stock.low52)}</MetadataListItem>
            <MetadataListItem label="베타">{stock.beta.toFixed(2)}</MetadataListItem>
          </MetadataList>
          <RangeBar label="52주 고저 내 현재가 위치" value={stock.price} low={stock.low52} high={stock.high52} />
          {operating.length > 0 && <Text type="supporting">이 종목을 운영 중인 전략: {operating.map((x) => x.name).join(', ')} (전략 자동 주문 발생 가능)</Text>}
        </VStack>
      </Area>

      <div className="grid grid-cols-[320px_minmax(0,1fr)_360px] gap-4 max-2xl:grid-cols-[320px_minmax(0,1fr)] max-lg:grid-cols-1">
        <Area title="10단계 호가" extra={<StatusDot variant="success" isPulsing label="5초 자동 갱신" />} rows={8} padded={false} isEmpty={book.asks.length === 0} emptyText="호가 정보 없음">
          <Table<BookRow>
            density="compact"
            dividers="none"
            data={bookRows}
            idKey="key"
            columns={[
              {
                key: 'kind',
                header: '구분',
                width: undefined,
                renderCell: (r) => (r.kind === 'mid' ? <Text type="supporting">스프레드 {formatInt(book.spread)}</Text> : <ToneText value={r.kind === 'ask' ? -1 : 1} type="supporting">{r.kind === 'ask' ? '매도' : '매수'}</ToneText>),
              },
              {
                key: 'price',
                header: '호가',
                align: 'end',
                renderCell: (r) =>
                  r.kind === 'mid' ? (
                    <Text weight="bold"><span className="tabular-nums">{formatInt(r.price)}</span></Text>
                  ) : (
                    <button type="button" className="cursor-pointer" onClick={() => { setPrice(r.price); setType('LIMIT') }}>
                      <ToneText value={r.kind === 'ask' ? -1 : 1} weight="semibold">{formatInt(r.price)}</ToneText>
                    </button>
                  ),
              },
              { key: 'qty', header: '잔량', align: 'end', renderCell: (r) => (r.kind === 'mid' ? '' : <Num>{formatInt(r.qty)}</Num>) },
              {
                key: 'bar',
                header: '',
                renderCell: (r) => (r.kind === 'mid' ? '' : <ProgressBar label="잔량 비중" isLabelHidden value={r.qty} max={maxBook} variant={r.kind === 'ask' ? 'accent' : 'error'} />),
              },
            ]}
          />
          <VStack gap={1} paddingInline={4} paddingBlock={3}>
            <HStack hAlign="between">
              <Text type="supporting">총 매도잔량 <span className="tabular-nums">{formatInt(book.totalAskQty)}</span></Text>
              <Text type="supporting">총 매수잔량 <span className="tabular-nums">{formatInt(book.totalBidQty)}</span></Text>
            </HStack>
            <ProgressBar label="매수 잔량 비율" isLabelHidden value={bidShare} max={100} variant="error" />
            <Text type="supporting">매수 {bidShare}% / 매도 {100 - bidShare}% · 스프레드 {formatInt(book.spread)}원</Text>
          </VStack>
        </Area>

        <Area title="최근 체결 틱" subtitle="30건" extra={<StatusDot variant="success" isPulsing label="5초 자동 갱신" />} rows={8} padded={false} isEmpty={ticks.length === 0} emptyText="체결 틱 없음">
          <div className="max-h-[560px] overflow-auto">
            <Table<Row<Tick>>
              density="compact"
              data={asRows(ticks).map((t, i) => ({ ...t, i }))}
              idKey="i"
              columns={[
                { key: 'time', header: '시각' },
                { key: 'price', header: '체결가', align: 'end', renderCell: (r) => <Num>{formatInt(r.price)}</Num> },
                { key: 'qty', header: '수량', align: 'end', renderCell: (r) => <Num>{formatInt(r.qty)}</Num> },
                { key: 'side', header: '구분', align: 'center', renderCell: (r) => <SideToken side={r.side} /> },
              ]}
            />
          </div>
        </Area>

        <VStack gap={4}>
          <Card padding={4}>
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center">
                <Heading level={4}>주문</Heading>
                <Token size="sm" color={side === 'BUY' ? 'red' : 'blue'} label={`${stock.name} ${sideLabel}`} />
              </HStack>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Token size="sm" color="gray" label="주문 출처: 수동" />
                <Text type="supporting">전략 자동 주문은 이 폼에서 만들 수 없고 미체결 표·거래 내역에서만 보입니다</Text>
              </HStack>
              {serverError && <Banner status="error" title="주문 실패" description={serverError} isDismissable onDismiss={() => setServerError(null)} />}
              <SegmentedControl label="매수 매도" value={side} onChange={(v: string) => setSide(v as Side)}>
                <SegmentedControlItem value="BUY" label="매수" />
                <SegmentedControlItem value="SELL" label="매도" />
              </SegmentedControl>
              <HStack gap={2} wrap="wrap">
                <SegmentedControl size="sm" label="주문 유형" value={type} onChange={(v: string) => setType(v as OrderType)}>
                  <SegmentedControlItem value="MARKET" label="시장가" />
                  <SegmentedControlItem value="LIMIT" label="지정가" />
                </SegmentedControl>
                <SegmentedControl size="sm" label="주문 조건" value={cond} onChange={(v: string) => setCond(v as OrderCondition)}>
                  {(['DAY', 'GTC', 'IOC', 'FOK'] as const).map((c) => (
                    <SegmentedControlItem key={c} value={c} label={c} />
                  ))}
                </SegmentedControl>
              </HStack>
              {type === 'LIMIT' ? (
                <NumberInput label="가격(원)" value={price} onChange={(v: number) => setPrice(v)} step={stock.tickSize} min={0} width="100%" status={priceError ? { type: 'error', message: priceError } : undefined} />
              ) : (
                <TextInput label="가격(원)" value="시장가" isReadOnly onChange={() => undefined} />
              )}
              <NumberInput label="수량(주)" value={qty} onChange={(v: number) => setQty(v)} step={1} min={0} width="100%" status={qtyError ? { type: 'error', message: qtyError } : undefined} />
              <HStack gap={1}>
                {[10, 25, 50, 100].map((p) => (
                  <Button key={p} size="sm" variant="secondary" label={`${p}%`} onClick={() => setQty(Math.max(0, Math.floor((maxQty * p) / 100)))} />
                ))}
              </HStack>
              <Divider />
              <VStack gap={1}>
                <HStack hAlign="between"><Text type="supporting">{side === 'BUY' ? '주문가능수량' : '보유수량'}</Text><Num>{formatQty(maxQty)}</Num></HStack>
                <HStack hAlign="between"><Text type="supporting">가용 예수금</Text><Num>{formatKRW(account.available)}</Num></HStack>
                <HStack hAlign="between"><Text type="supporting">예상 주문금액</Text><Num>{formatKRW(est.amount)}</Num></HStack>
                <HStack hAlign="between"><Text type="supporting">수수료</Text><Num>{formatKRW(est.fee)}</Num></HStack>
                {side === 'SELL' && <HStack hAlign="between"><Text type="supporting">거래세</Text><Num>{formatKRW(est.tax)}</Num></HStack>}
                <HStack hAlign="between"><Text weight="semibold">총액</Text><Num weight="bold">{formatKRW(est.total)}</Num></HStack>
              </VStack>
              <HStack gap={2} vAlign="center">
                <Button
                  label={submitting ? '제출 중…' : `${sideLabel} 주문`}
                  variant={side === 'BUY' ? 'destructive' : 'primary'}
                  isLoading={submitting}
                  isDisabled={invalid || submitting}
                  onClick={() => setConfirm(true)}
                  width="100%"
                />
                <Button label="초기화" variant="ghost" onClick={reset} isDisabled={submitting} />
              </HStack>
              {est.warnings.length > 0 && <Text type="supporting">경고 {est.warnings.length}건이 있습니다</Text>}
            </VStack>
          </Card>
          <Area title="리스크 점검" rows={2}>
            {est.warnings.length === 0 ? (
              <StatusDot variant="success" label="검사 통과" />
            ) : (
              <VStack gap={1}>
                {est.warnings.map((w) => (
                  <StatusDot key={w} variant="warning" label={w} />
                ))}
              </VStack>
            )}
          </Area>
        </VStack>
      </div>

      <Area
        title="미체결 주문"
        subtitle={`미체결 ${open.length}건`}
        extra={
          <HStack gap={2} vAlign="center">
            <SegmentedControl size="sm" label="출처 필터" value={srcFilter} onChange={setSrcFilter}>
              <SegmentedControlItem value="ALL" label="전체" />
              <SegmentedControlItem value="MANUAL" label="수동" />
              <SegmentedControlItem value="STRATEGY" label="전략 자동" />
            </SegmentedControl>
            <StatusDot variant="success" isPulsing label="5초 자동 갱신" />
          </HStack>
        }
        rows={4}
        padded={false}
        isEmpty={open.length === 0}
        emptyText="미체결 주문이 없습니다"
      >
        <Table<Row<Order>>
          density="compact"
          data={asRows(openSort.apply(open))}
          idKey="id"
          plugins={{ sortable: openSort.plugin }}
          columns={[
            { key: 'id', header: '주문번호' },
            { key: 'name', header: '종목', sortable: true },
            { key: 'side', header: '구분', align: 'center', renderCell: (r) => <SideToken side={r.side} /> },
            { key: 'source', header: '출처', align: 'center', renderCell: (r) => <OrderSourceToken source={r.source} /> },
            { key: 'strategyName', header: '전략명', renderCell: (r) => (r.source === 'STRATEGY' ? (r.strategyName ?? '-') : '-') },
            { key: 'type', header: '유형/조건', align: 'center', renderCell: (r) => `${r.type}/${r.condition}` },
            { key: 'qty', header: '수량', align: 'end', renderCell: (r) => <Num>{formatInt(r.qty)}</Num> },
            { key: 'filledQty', header: '체결수량', align: 'end', renderCell: (r) => <Num>{formatInt(r.filledQty)}</Num> },
            { key: 'limitPrice', header: '지정가', align: 'end', renderCell: (r) => (r.limitPrice === null ? '-' : <Num>{formatKRW(r.limitPrice)}</Num>) },
            { key: 'status', header: '상태', align: 'center', sortable: true, renderCell: (r) => <StatusLabel status={r.status} /> },
            { key: 'createdAt', header: '주문시각', sortable: true, renderCell: (r) => formatDateTime(r.createdAt) },
            {
              key: 'action',
              header: '작업',
              align: 'center',
              renderCell: (r) =>
                cancelling.has(r.id) ? (
                  <Text type="supporting">취소 중…</Text>
                ) : (
                  <HStack gap={1} hAlign="center">
                    <AmendPopover order={r} onApply={(v) => { setEdits((e) => ({ ...e, [r.id]: v })); showToast({ body: `주문 ${r.id} 정정이 접수되었습니다`, type: 'info' }) }} />
                    <Button size="sm" variant="ghost" label="취소" onClick={() => setCancelTarget(r)} />
                  </HStack>
                ),
            },
          ]}
        />
      </Area>

      <Dialog isOpen={confirm} onOpenChange={setConfirm} purpose="form" width={420}>
        <DialogHeader title="주문 확인" subtitle="아래 내용으로 주문을 제출합니다" onOpenChange={setConfirm} />
        <VStack gap={3} padding={4}>
          <MetadataList>
            <MetadataListItem label="종목">{stock.name} ({stock.code})</MetadataListItem>
            <MetadataListItem label="방향"><ToneText value={side === 'BUY' ? 1 : -1} weight="semibold">{sideLabel}</ToneText></MetadataListItem>
            <MetadataListItem label="유형/조건">{type === 'MARKET' ? '시장가' : '지정가'} / {cond}</MetadataListItem>
            <MetadataListItem label="수량">{formatQty(qty)}</MetadataListItem>
            <MetadataListItem label="가격">{type === 'MARKET' ? '시장가' : formatKRW(price)}</MetadataListItem>
            <MetadataListItem label="총액">{formatKRW(est.total)}</MetadataListItem>
          </MetadataList>
          <HStack gap={2} hAlign="end">
            <Button label="취소" variant="ghost" onClick={() => setConfirm(false)} />
            <Button label="확인" variant="primary" onClick={submit} />
          </HStack>
        </VStack>
      </Dialog>
      <AlertDialog
        isOpen={cancelTarget !== null}
        onOpenChange={(o: boolean) => !o && setCancelTarget(null)}
        title="주문을 취소할까요?"
        description={cancelTarget ? `${cancelTarget.id} · ${cancelTarget.name}${formatQty(cancelTarget.qty - cancelTarget.filledQty)} 미체결 수량이 취소됩니다.${cancelTarget.source === 'STRATEGY' ? ' 전략이 같은 signal로 다시 주문할 수 있습니다.' : ''}` : ''}
        actionLabel="주문 취소"
        actionVariant="destructive"
        cancelLabel="닫기"
        onAction={() => cancelTarget && doCancel(cancelTarget)}
      />
    </VStack>
  )
}

function AmendPopover({ order, onApply }: { order: Order; onApply: (v: { limitPrice: number; qty: number }) => void }) {
  const [open, setOpen] = useState(false)
  const [p, setP] = useState(order.limitPrice ?? 0)
  const [q, setQ] = useState(order.qty)
  const tick = getStock(order.code).tickSize
  const err = p % tick !== 0 || p <= 0 ? `호가단위(${formatInt(tick)}원)에 맞아야 합니다` : q < order.filledQty + 1 ? '체결수량보다 커야 합니다' : undefined
  return (
    <Popover
      isOpen={open}
      onOpenChange={setOpen}
      label="주문 정정"
      width={260}
      content={
        <VStack gap={2}>
          <NumberInput label="정정 가격" value={p} onChange={(v: number) => setP(v)} step={tick} width="100%" status={err ? { type: 'error', message: err } : undefined} />
          <NumberInput label="정정 수량" value={q} onChange={(v: number) => setQ(v)} width="100%" />
          <Button
            label="정정 확인"
            variant="primary"
            isDisabled={Boolean(err)}
            onClick={() => {
              onApply({ limitPrice: p, qty: q })
              setOpen(false)
            }}
          />
        </VStack>
      }
    >
      <Button size="sm" variant="ghost" label="정정" />
    </Popover>
  )
}
