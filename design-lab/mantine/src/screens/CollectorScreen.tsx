import { Fragment, useMemo, useState } from 'react'
import { AreaChart, LineChart } from '@mantine/charts'
import { ActionIcon, Alert, Badge, Button, Group, Loader, Paper, Progress, Select, SimpleGrid, Stack, Table, Text, Tooltip } from '@mantine/core'
import { IconAlertTriangle, IconArrowRight, IconRefresh } from '@tabler/icons-react'
import { useApp } from '../appContext'
import { TipBox } from '../charts'
import { Area, ConnBadge, Kpi, SortTh } from '../ui'
import { CONN_COLOR, useSort } from '../uiUtil'
import { COLLECTOR_STATUS as C, type CollectorError, type CollectorSource } from '../shared/data'
import { CONN_LABEL, formatAge, formatDateTime, formatInt, formatKRW, formatMs, formatPercent } from '../shared/format'

const SRC_FILTER = ['UPBIT', 'KIS']
const LEVEL_RANK: Record<string, number> = { WARN: 1, ERROR: 2 }
const E_GET: Record<string, (e: CollectorError) => number | string> = { at: (e) => e.at, level: (e) => LEVEL_RANK[e.level] }
const BUFFER_WARN = 0
const stat = (vals: number[]) => ({ cur: vals[vals.length - 1], avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length), max: Math.max(...vals) })

export default function CollectorScreen() {
  const { refreshing, refresh, setDemo } = useApp()
  const [src, setSrc] = useState<string | null>(null)
  const upbit = stat(C.latency.map((p) => p.upbitMs))
  const kis = stat(C.latency.map((p) => p.kisMs))
  const series = [
    ...(!src || src === 'UPBIT' ? [{ name: 'upbitMs', label: 'Upbit', color: 'indigo.6' }] : []),
    ...(!src || src === 'KIS' ? [{ name: 'kisMs', label: '한국투자증권', color: 'orange.6' }] : []),
  ]
  const flow: [string, string][] = [['외부 API (WebSocket/REST)', C.sources.some((s) => s.status === 'DISCONNECTED') ? 'DISCONNECTED' : C.sources.some((s) => s.status === 'DEGRADED') ? 'DEGRADED' : 'CONNECTED'],
    ['이벤트 버퍼', C.buffer.dropped24h > 0 ? 'DEGRADED' : 'CONNECTED'], ['Redis(최신가)', C.redis.status], ['PostgreSQL(히스토리 batch)', C.postgres.status]]

  return (
    <Stack gap="sm">
      <Paper p="sm">
        <Group justify="space-between" wrap="wrap">
          <Group gap="sm"><Text size="sm" fw={650}>기준 시각 {formatDateTime(C.asOf)}</Text><Badge color="gray" variant="dot" size="sm">10초 자동 갱신</Badge></Group>
          <ActionIcon variant="default" onClick={refresh} disabled={refreshing} aria-label="새로고침">{refreshing ? <Loader size={14} /> : <IconRefresh size={16} />}</ActionIcon>
        </Group>
        <Group gap={6} mt="xs" wrap="wrap">
          {flow.map(([label, st], i) => (
            <Fragment key={label}>
              {i > 0 && <IconArrowRight size={14} />}
              <Badge size="lg" variant="light" color={CONN_COLOR[st as keyof typeof CONN_COLOR]} leftSection={<span style={{ width: 8, height: 8, borderRadius: 4, background: `var(--mantine-color-${CONN_COLOR[st as keyof typeof CONN_COLOR]}-6)` }} />}>{label}</Badge>
            </Fragment>
          ))}
        </Group>
      </Paper>

      <Area title="소스 연결" emptyText="연결된 소스가 없습니다" onRetry={() => setDemo('ready')}>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
          {C.sources.map((s) => <SourceCard key={s.id} s={s} active={src === s.id} onPick={() => setSrc(src === s.id ? null : s.id)} />)}
        </SimpleGrid>
      </Area>

      <Area title="WebSocket 지연 (최근 60분)" emptyText="지연 데이터가 없습니다" skeleton={8} onRetry={() => setDemo('ready')}
        extra={src ? <Badge color="indigo" style={{ cursor: 'pointer' }} onClick={() => setSrc(null)}>{src} ✕ 필터 해제</Badge> : undefined}>
        <SimpleGrid cols={{ base: 2, md: 6 }} spacing="xs" mb="xs">
          {([['Upbit 현재', upbit.cur], ['Upbit 60분 평균', upbit.avg], ['Upbit 60분 최대', upbit.max], ['한국투자증권 현재', kis.cur], ['한국투자증권 60분 평균', kis.avg], ['한국투자증권 60분 최대', kis.max]] as const).map(([k, v]) => (
            <Paper key={k} p="xs"><Text size="xs" c="dimmed">{k}</Text><Text size="sm" fw={700}>{formatMs(v)}</Text></Paper>
          ))}
        </SimpleGrid>
        <LineChart h={220} data={C.latency} dataKey="time" series={series} curveType="linear" withDots={false} withLegend legendProps={{ verticalAlign: 'top', height: 24 }}
          yAxisProps={{ width: 52, tickFormatter: (v: number) => `${v}ms` }} xAxisProps={{ minTickGap: 40 }}
          tooltipProps={{ content: ({ payload, label }: { payload?: readonly { name?: unknown; value?: unknown; color?: unknown }[]; label?: unknown }) => !payload || payload.length === 0 ? null :
            <TipBox label={String(label)} rows={payload.map((p) => ({ name: String(series.find((s) => s.name === p.name)?.label ?? p.name), color: String(p.color), text: formatMs(Number(p.value)) }))} /> }} />
        <Text size="xs" c="dimmed" mt="xs">초당 이벤트 수</Text>
        <AreaChart h={90} data={C.latency} dataKey="time" series={[{ name: 'eventsPerSec', label: '초당 이벤트', color: 'teal.6' }]} curveType="linear" withDots={false}
          withXAxis={false} yAxisProps={{ width: 52 }} valueFormatter={(v) => `${formatInt(v)}건/초`} />
      </Area>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="sm">
        <Area title="Redis 최신가" flush emptyText="Redis 데이터가 없습니다" onRetry={() => setDemo('ready')}>
          <SimpleGrid cols={{ base: 2, sm: 5 }} spacing="xs" p="sm">
            <div><Text size="xs" c="dimmed">상태</Text><ConnBadge status={C.redis.status} /></div>
            <div><Text size="xs" c="dimmed">마지막 갱신</Text><Text size="xs" fw={600}>{formatDateTime(C.redis.lastUpdateAt)}</Text></div>
            <div><Text size="xs" c="dimmed">키 수</Text><Text size="xs" fw={600}>{formatInt(C.redis.keys)}</Text></div>
            <div><Text size="xs" c="dimmed">메모리</Text><Text size="xs" fw={600}>{C.redis.memoryMb}MB</Text></div>
            <div><Text size="xs" c="dimmed">적중률</Text><Text size="xs" fw={600}>{formatPercent(C.redis.hitRate)}</Text></div>
          </SimpleGrid>
          <Table.ScrollContainer minWidth={520}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>키</Table.Th><Table.Th>종목</Table.Th><Table.Th ta="right">가격</Table.Th><Table.Th>갱신 시각</Table.Th><Table.Th ta="right">경과</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>{C.redis.latest.map((r) => (
                <Table.Tr key={r.key}><Table.Td>{r.key}</Table.Td><Table.Td>{r.name}</Table.Td><Table.Td ta="right">{formatKRW(r.price)}</Table.Td><Table.Td>{formatDateTime(r.updatedAt)}</Table.Td><Table.Td ta="right">{formatMs(r.ageMs)}</Table.Td></Table.Tr>))}</Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Area>

        <Area title="PostgreSQL 히스토리 적재" flush emptyText="적재 데이터가 없습니다" onRetry={() => setDemo('ready')}>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs" p="sm">
            <Kpi label="적재 총 행 수" value={formatInt(C.postgres.totalRows)} /><Kpi label="오늘 적재 행 수" value={formatInt(C.postgres.todayRows)} />
            <Kpi label="24시간 batch" value={`${formatInt(C.postgres.batches24h)}건`} /><Kpi label="평균 batch 크기" value={formatInt(C.postgres.avgBatchSize)} />
            <Kpi label="평균 batch 소요" value={formatMs(C.postgres.avgBatchMs)} /><Kpi label="실패 batch" value={`${formatInt(C.postgres.failedBatches24h)}건`} />
            <Kpi label="마지막 batch" value={formatDateTime(C.postgres.lastBatchAt).slice(11)} />
          </SimpleGrid>
          <Table>
            <Table.Thead><Table.Tr><Table.Th>테이블</Table.Th><Table.Th ta="right">행 수</Table.Th><Table.Th>마지막 batch 시각</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>{C.postgres.tables.map((t) => <Table.Tr key={t.name}><Table.Td>{t.name}</Table.Td><Table.Td ta="right">{formatInt(t.rows)}</Table.Td><Table.Td>{formatDateTime(t.lastBatchAt)}</Table.Td></Table.Tr>)}</Table.Tbody>
          </Table>
        </Area>
      </SimpleGrid>

      <Area title="이벤트 버퍼" emptyText="버퍼 정보가 없습니다" onRetry={() => setDemo('ready')}>
        <Stack gap="xs">
          <Group justify="space-between"><Text size="sm" fw={650}>대기 {formatInt(C.buffer.pending)} / 용량 {formatInt(C.buffer.capacity)}</Text><Text size="xs">사용률 {formatPercent(C.buffer.usagePct)}</Text></Group>
          <Progress value={C.buffer.usagePct} color={C.buffer.usagePct > 80 ? 'red' : 'indigo'} size="lg" />
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
            <div><Text size="xs" c="dimmed">flush 정책</Text><Text size="xs" fw={600}>{C.buffer.flushPolicy}</Text></div>
            <div><Text size="xs" c="dimmed">마지막 flush</Text><Text size="xs" fw={600}>{formatDateTime(C.buffer.lastFlushAt)}</Text></div>
            <div><Text size="xs" c="dimmed">24시간 폐기</Text><Text size="xs" fw={600}>{formatInt(C.buffer.dropped24h)}건</Text></div>
          </SimpleGrid>
          {C.buffer.dropped24h > BUFFER_WARN && <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={16} />} py={6}>최근 24시간 동안 {formatInt(C.buffer.dropped24h)}건이 폐기되었습니다.</Alert>}
        </Stack>
      </Area>

      <ErrorLog src={src} />
    </Stack>
  )
}

function SourceCard({ s, active, onPick }: { s: CollectorSource; active: boolean; onPick: () => void }) {
  return (
    <Paper p="sm" component="div" style={{ borderColor: active ? 'var(--mantine-color-indigo-filled)' : undefined, borderWidth: active ? 2 : 1 }}>
      {s.status === 'DISCONNECTED' && (
        <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />} mb="xs" py={6}><Group justify="space-between"><Text size="xs">연결이 끊겼습니다.</Text><Button size="compact-xs" variant="default">재연결 시도</Button></Group></Alert>
      )}
      <Group justify="space-between" mb={6}>
        <Group gap={6}><Text fw={700} size="sm">{s.name}</Text><ConnBadge status={s.status} /></Group>
        <Button size="compact-xs" variant={active ? 'filled' : 'default'} onClick={onPick}>{active ? '필터 해제' : '이 소스만 보기'}</Button>
      </Group>
      <SimpleGrid cols={3} spacing="xs" mb="xs">
        <div><Text size="xs" c="dimmed">연결 시작</Text><Text size="xs" fw={600}>{formatDateTime(s.connectedSince)}</Text></div>
        <div><Text size="xs" c="dimmed">24시간 재연결</Text><Text size="xs" fw={600}>{formatInt(s.reconnects24h)}회</Text></div>
        <div><Text size="xs" c="dimmed">구독 종목</Text><Text size="xs" fw={600}>{formatInt(s.subscribedSymbols)}개</Text></div>
      </SimpleGrid>
      <Group justify="space-between"><Text size="xs" c="dimmed">WebSocket 슬롯</Text><Text size="xs" fw={600}>{s.wsSlotsUsed}/{s.wsSlotsMax}</Text></Group>
      <Progress value={(s.wsSlotsUsed / s.wsSlotsMax) * 100} size="sm" mb="xs" />
      {s.channels.map((c) => (
        <Group key={c.channel} justify="space-between" py={2}>
          <Group gap={6}><Text size="xs" fw={600} w={36}>{c.channel}</Text><Tooltip label={CONN_LABEL[c.status]}><Badge color={CONN_COLOR[c.status]} variant="light" size="xs">{CONN_LABEL[c.status]}</Badge></Tooltip></Group>
          <Text size="xs">지연 {formatMs(c.latencyMs)}</Text><Text size="xs" c="dimmed">마지막 수신 {formatAge((Date.parse(C.asOf) - Date.parse(c.lastMessageAt)) / 1000)}</Text>
        </Group>
      ))}
    </Paper>
  )
}

function ErrorLog({ src }: { src: string | null }) {
  const { setDemo } = useApp()
  const [source, setSource] = useState<string | null>(null)
  const [level, setLevel] = useState<string | null>(null)
  const [resolved, setResolved] = useState('ALL')
  const [open, setOpen] = useState<string | null>(null)
  const eff = src ?? source
  const rows = useMemo(() => C.errors.filter((e) => (!eff || e.source === eff) && (!level || e.level === level) && (resolved === 'ALL' || (resolved === 'Y') === e.resolved)), [eff, level, resolved])
  const { sorted, key, dir, toggle } = useSort(rows, 'at', 'desc', E_GET)
  const th = { sortKey: key, dir, onSort: toggle }
  return (
    <Area title={`오류 로그 · ${rows.length}건`} flush emptyText="기록된 오류가 없습니다" onRetry={() => setDemo('ready')}>
      <Group gap="xs" p="sm" align="flex-end" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
        <Select label="출처" size="xs" w={130} clearable placeholder="전체" value={eff} onChange={setSource} disabled={!!src} data={['UPBIT', 'KIS', 'REDIS', 'POSTGRES', 'BUFFER']} />
        <Select label="수준" size="xs" w={110} clearable placeholder="전체" value={level} onChange={setLevel} data={['WARN', 'ERROR']} />
        <Select label="해결 여부" size="xs" w={120} allowDeselect={false} value={resolved} onChange={(v) => setResolved(v ?? 'ALL')} data={[{ value: 'ALL', label: '전체' }, { value: 'Y', label: '해결' }, { value: 'N', label: '진행 중' }]} />
        {src && <Text size="xs" c="dimmed">소스 카드 필터: {SRC_FILTER.find((x) => x === src)}</Text>}
      </Group>
      {sorted.length === 0 ? <Text ta="center" c="dimmed" py="lg" size="sm">기록된 오류가 없습니다</Text> : (
        <Table.ScrollContainer minWidth={900} h={420}>
          <Table>
            <Table.Thead><Table.Tr>
              <SortTh label="시각" k="at" align="left" {...th} /><Table.Th ta="center">출처</Table.Th><SortTh label="수준" k="level" align="center" {...th} /><Table.Th>코드</Table.Th><Table.Th>메시지</Table.Th><Table.Th ta="center">해결 여부</Table.Th>
            </Table.Tr></Table.Thead>
            <Table.Tbody>
              {sorted.map((e) => (
                <Fragment key={e.id}>
                  <Table.Tr onClick={() => setOpen(open === e.id ? null : e.id)} style={{ cursor: 'pointer' }}>
                    <Table.Td>{formatDateTime(e.at)}</Table.Td><Table.Td ta="center"><Badge color="gray" size="sm">{e.source}</Badge></Table.Td>
                    <Table.Td ta="center"><Badge color={e.level === 'ERROR' ? 'red' : 'yellow'} size="sm">{e.level}</Badge></Table.Td><Table.Td>{e.code}</Table.Td>
                    <Table.Td><Text size="xs" lineClamp={1}>{e.message}</Text></Table.Td><Table.Td ta="center"><Badge color={e.resolved ? 'teal' : 'orange'} variant="light" size="sm">{e.resolved ? '해결' : '진행 중'}</Badge></Table.Td>
                  </Table.Tr>
                  {open === e.id && <Table.Tr><Table.Td colSpan={6} bg="var(--mantine-color-default-hover)"><Text size="xs">{e.message}</Text></Table.Td></Table.Tr>}
                </Fragment>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Area>
  )
}
