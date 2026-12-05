import { useMemo, useState } from 'react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Grid } from '@astryxdesign/core/Grid'
import { Icon } from '@astryxdesign/core/Icon'
import { IconButton } from '@astryxdesign/core/IconButton'
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { SelectableCard } from '@astryxdesign/core/SelectableCard'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Table, useTableRowExpansion } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { Token } from '@astryxdesign/core/Token'
import { COLLECTOR_STATUS, type CollectorError, type PostgresTable, type RedisPriceRow } from '../shared/data'
import { CONN_LABEL, formatCount, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatTime } from '../shared/format'
import { useApp } from '../ui/app-context'
import { Area, ConnDot, Num } from '../ui/common'
import { RefreshIcon } from '../ui/icons'
import { HoverLine, Legend, LineChart, type LineHover, type LineSpec } from '../ui/charts'
import { asRows, useSort, type Row } from '../ui/table'

const C = COLLECTOR_STATUS
const TODAY = '2026-11-13'
const opt = (all: string, list: string[]) => [{ value: 'ALL', label: all }, ...list.map((v) => ({ value: v, label: v }))]

export function CollectorScreen() {
  const { refresh, refreshing } = useApp()
  const [src, setSrc] = useState<string | null>(null)
  const [hover, setHover] = useState<LineHover | null>(null)
  const [fSource, setFSource] = useState('ALL')
  const [fLevel, setFLevel] = useState('ALL')
  const [fResolved, setFResolved] = useState('ALL')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const lines = useMemo<LineSpec[]>(() => {
    const all: LineSpec[] = [
      { id: 'UPBIT', name: 'Upbit', color: '--color-data-categorical-blue', data: C.latency.map((p) => ({ time: `${TODAY}T${p.time}`, value: p.upbitMs })), format: formatMs },
      { id: 'KIS', name: '한국투자증권', color: '--color-data-categorical-orange', data: C.latency.map((p) => ({ time: `${TODAY}T${p.time}`, value: p.kisMs })), format: formatMs },
    ]
    return src ? all.filter((l) => l.id === src) : all
  }, [src])
  const eps = useMemo<LineSpec[]>(() => [{ id: 'eps', name: '초당 이벤트 수', color: '--color-data-categorical-teal', area: true, data: C.latency.map((p) => ({ time: `${TODAY}T${p.time}`, value: p.eventsPerSec })), format: (v) => `${formatInt(v)}/s` }], [])
  const stat = (key: 'upbitMs' | 'kisMs') => {
    const v = C.latency.map((p) => p[key])
    return { now: v[v.length - 1], avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.max(...v) }
  }
  const errSort = useSort<CollectorError>('at', 'descending', { at: (r) => r.at, level: (r) => r.level })
  const errors = C.errors.filter((e) => (fSource === 'ALL' || e.source === fSource) && (fLevel === 'ALL' || e.level === fLevel) && (fResolved === 'ALL' || (fResolved === 'done' ? e.resolved : !e.resolved)) && (!src || e.source === src))
  const expansion = useTableRowExpansion<Row<CollectorError>>({
    expandedKeys: expanded,
    onToggle: (k) => setExpanded((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n }),
    getRowKey: (r) => r.id,
    getRowLabel: (r) => r.code,
    hasRowClickExpansion: true,
    renderExpanded: (r) => <Text>{r.message}</Text>,
  })
  const bufDot = C.buffer.dropped24h > 0 ? 'DEGRADED' : 'CONNECTED'
  const flow = [
    { name: '외부 API (WebSocket/REST)', status: C.sources.some((s) => s.status === 'DISCONNECTED') ? 'DISCONNECTED' : C.sources.some((s) => s.status === 'DEGRADED') ? 'DEGRADED' : 'CONNECTED' },
    { name: '이벤트 버퍼', status: bufDot },
    { name: 'Redis(최신가)', status: C.redis.status },
    { name: 'PostgreSQL(히스토리 batch)', status: C.postgres.status },
  ] as const

  return (
    <VStack gap={4} padding={4}>
      <Area title="수집 흐름" rows={1} extra={
        <HStack gap={2} vAlign="center">
          <Text type="supporting">기준 시각 {formatDateTime(C.asOf)}</Text>
          <Text type="supporting">10초 자동 갱신</Text>
          <IconButton label="새로고침" icon={<Icon icon={RefreshIcon} />} variant="ghost" size="sm" isLoading={refreshing} onClick={refresh} />
        </HStack>
      }>
        <HStack gap={2} wrap="wrap" vAlign="center">
          {flow.map((f, i) => (
            <HStack key={f.name} gap={2} vAlign="center">
              {i > 0 && <Text color="secondary">{i === 3 ? '/' : '→'}</Text>}
              <Token size="md" color="gray" label={f.name} />
              <ConnDot status={f.status} />
            </HStack>
          ))}
        </HStack>
      </Area>

      <Area title="소스 연결" subtitle="카드를 선택하면 지연 차트·오류 로그를 해당 소스로 필터" rows={3}>
        <Grid columns={{ minWidth: 380 }} gap={3}>
          {C.sources.map((s) => (
            <SelectableCard key={s.id} label={s.name} isSelected={src === s.id} onChange={(on: boolean) => setSrc(on ? s.id : null)} padding={3}>
              <VStack gap={2}>
                {s.status === 'DISCONNECTED' && <Banner status="error" title={`${s.name} 연결 끊김`} endContent={<Button size="sm" label="재연결 시도" isDisabled />} />}
                <HStack hAlign="between" vAlign="center"><Text weight="semibold">{s.name}</Text><ConnDot status={s.status} /></HStack>
                <MetadataList columns={3}>
                  <MetadataListItem label="연결 시작">{formatDateTime(s.connectedSince)}</MetadataListItem>
                  <MetadataListItem label="24시간 재연결">{formatCount(s.reconnects24h, '회')}</MetadataListItem>
                  <MetadataListItem label="구독 종목">{formatCount(s.subscribedSymbols, '개')}</MetadataListItem>
                </MetadataList>
                <VStack gap={0.5}>
                  <HStack hAlign="between"><Text type="supporting">WebSocket 슬롯</Text><Num>{s.wsSlotsUsed}/{s.wsSlotsMax}</Num></HStack>
                  <ProgressBar label="WebSocket 슬롯 사용" isLabelHidden value={s.wsSlotsUsed} max={s.wsSlotsMax} />
                </VStack>
                <Table
                  density="compact"
                  data={s.channels.map((c) => ({ ...c }))}
                  idKey="channel"
                  columns={[
                    { key: 'channel', header: '채널' },
                    { key: 'status', header: '상태', align: 'center', renderCell: (r) => <ConnDot status={r.status as 'CONNECTED'} text={CONN_LABEL[r.status as string]} /> },
                    { key: 'latencyMs', header: '지연', align: 'end', renderCell: (r) => <Num>{formatMs(r.latencyMs as number)}</Num> },
                    { key: 'lastMessageAt', header: '마지막 수신', renderCell: (r) => formatTime(r.lastMessageAt as string) },
                  ]}
                />
              </VStack>
            </SelectableCard>
          ))}
        </Grid>
      </Area>

      <Area title="WebSocket 지연" subtitle="최근 60분" rows={6}>
        <VStack gap={3}>
          <Grid columns={{ minWidth: 220 }} gap={3}>
            {([['Upbit', stat('upbitMs')], ['한국투자증권', stat('kisMs')]] as const).map(([n, v]) => (
              <HStack key={n} gap={4} wrap="wrap">
                <VStack gap={0.5}><Text type="supporting">{n} 현재</Text><Num weight="semibold">{formatMs(v.now)}</Num></VStack>
                <VStack gap={0.5}><Text type="supporting">60분 평균</Text><Num weight="semibold">{formatMs(v.avg)}</Num></VStack>
                <VStack gap={0.5}><Text type="supporting">60분 최대</Text><Num weight="semibold">{formatMs(v.max)}</Num></VStack>
              </HStack>
            ))}
          </Grid>
          <HStack hAlign="between" wrap="wrap" gap={2}>
            <Legend items={lines.map((l) => ({ name: l.name, token: l.color }))} />
            <HoverLine hover={hover} />
          </HStack>
          <LineChart lines={lines} height={220} onHover={setHover} />
          <LineChart lines={eps} height={120} />
        </VStack>
      </Area>

      <div className="grid grid-cols-2 gap-4 max-2xl:grid-cols-1">
        <Area title="Redis 최신가" rows={5} padded={false}>
          <VStack gap={2}>
            <div className="px-4"><MetadataList orientation="horizontal">
              <MetadataListItem label="상태"><ConnDot status={C.redis.status} /></MetadataListItem>
              <MetadataListItem label="마지막 갱신">{formatDateTime(C.redis.lastUpdateAt)}</MetadataListItem>
              <MetadataListItem label="키 수">{formatInt(C.redis.keys)}</MetadataListItem>
              <MetadataListItem label="메모리">{C.redis.memoryMb} MB</MetadataListItem>
              <MetadataListItem label="적중률">{formatPercent(C.redis.hitRate)}</MetadataListItem>
            </MetadataList></div>
            <Table<Row<RedisPriceRow>>
              density="compact"
              data={asRows(C.redis.latest)}
              idKey="key"
              columns={[
                { key: 'key', header: '키' },
                { key: 'name', header: '종목' },
                { key: 'price', header: '가격', align: 'end', renderCell: (r) => <Num>{formatKRW(r.price)}</Num> },
                { key: 'updatedAt', header: '갱신 시각', renderCell: (r) => formatTime(r.updatedAt) },
                { key: 'ageMs', header: '경과', align: 'end', renderCell: (r) => <Num>{formatMs(r.ageMs)}</Num> },
              ]}
            />
          </VStack>
        </Area>

        <Area title="PostgreSQL 히스토리 적재" rows={5} padded={false}>
          <VStack gap={2}>
            <div className="px-4"><MetadataList orientation="horizontal">
              <MetadataListItem label="적재 총 행 수">{formatInt(C.postgres.totalRows)}</MetadataListItem>
              <MetadataListItem label="오늘 적재">{formatInt(C.postgres.todayRows)}</MetadataListItem>
              <MetadataListItem label="24시간 batch">{formatCount(C.postgres.batches24h)}</MetadataListItem>
              <MetadataListItem label="평균 batch 크기">{formatInt(C.postgres.avgBatchSize)}</MetadataListItem>
              <MetadataListItem label="평균 소요">{formatMs(C.postgres.avgBatchMs)}</MetadataListItem>
              <MetadataListItem label="실패 batch">{formatCount(C.postgres.failedBatches24h)}</MetadataListItem>
              <MetadataListItem label="마지막 batch">{formatDateTime(C.postgres.lastBatchAt)}</MetadataListItem>
            </MetadataList></div>
            <Table<Row<PostgresTable>>
              density="compact"
              data={asRows(C.postgres.tables)}
              idKey="name"
              columns={[
                { key: 'name', header: '테이블' },
                { key: 'rows', header: '행 수', align: 'end', renderCell: (r) => <Num>{formatInt(r.rows)}</Num> },
                { key: 'lastBatchAt', header: '마지막 batch 시각', renderCell: (r) => formatDateTime(r.lastBatchAt) },
              ]}
            />
          </VStack>
        </Area>
      </div>

      <Area title="이벤트 버퍼" rows={3}>
        <VStack gap={2}>
          {C.buffer.dropped24h > 0 && <Banner status="warning" title={`24시간 폐기 ${formatCount(C.buffer.dropped24h)}`} description="버퍼 용량 초과로 이벤트가 폐기되었습니다" />}
          <HStack hAlign="between"><Text>대기 {formatInt(C.buffer.pending)} / 용량 {formatInt(C.buffer.capacity)}</Text><Num weight="semibold">{formatPercent(C.buffer.usagePct)}</Num></HStack>
          <ProgressBar label="버퍼 사용률" isLabelHidden value={C.buffer.usagePct} max={100} variant={C.buffer.usagePct > 80 ? 'warning' : 'accent'} />
          <MetadataList orientation="horizontal">
            <MetadataListItem label="flush 정책">{C.buffer.flushPolicy}</MetadataListItem>
            <MetadataListItem label="마지막 flush">{formatDateTime(C.buffer.lastFlushAt)}</MetadataListItem>
            <MetadataListItem label="24시간 폐기">{formatCount(C.buffer.dropped24h)}</MetadataListItem>
          </MetadataList>
        </VStack>
      </Area>

      <Area
        title="오류 로그"
        subtitle={`${errors.length}건`}
        rows={5}
        padded={false}
        isEmpty={errors.length === 0}
        emptyText="기록된 오류가 없습니다"
        extra={
          <HStack gap={2}>
            <Selector size="sm" label="출처" value={fSource} onChange={setFSource} options={opt('출처 전체', ['UPBIT', 'KIS', 'REDIS', 'POSTGRES', 'BUFFER'])} width={130} />
            <Selector size="sm" label="수준" value={fLevel} onChange={setFLevel} options={opt('수준 전체', ['WARN', 'ERROR'])} width={120} />
            <Selector size="sm" label="해결 여부" value={fResolved} onChange={setFResolved} options={[{ value: 'ALL', label: '해결 여부 전체' }, { value: 'done', label: '해결' }, { value: 'open', label: '진행 중' }]} width={150} />
          </HStack>
        }
      >
        <Table<Row<CollectorError>>
          density="compact"
          data={asRows(errSort.apply(errors))}
          idKey="id"
          plugins={{ sortable: errSort.plugin, expansion: expansion as never }}
          columns={[
            { key: 'at', header: '시각', sortable: true, renderCell: (r) => formatDateTime(r.at) },
            { key: 'source', header: '출처', align: 'center' },
            { key: 'level', header: '수준', align: 'center', sortable: true, renderCell: (r) => <Token size="sm" color={r.level === 'ERROR' ? 'red' : 'orange'} label={r.level} /> },
            { key: 'code', header: '코드' },
            { key: 'message', header: '메시지' },
            { key: 'resolved', header: '해결 여부', align: 'center', renderCell: (r) => (r.resolved ? '해결' : '진행 중') },
          ]}
        />
      </Area>
    </VStack>
  )
}
