import { useMemo, useState } from 'react'
import { Alert, Badge, Button, Card, Col, Descriptions, Progress, Row, Select, Space, Steps, Table, Tag, Typography, theme } from 'antd'
import type { TableColumnsType } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { COLLECTOR_STATUS as C, type CollectorChannel, type CollectorError, type ConnStatus, type PostgresTable, type RedisPriceRow } from '../shared/data'
import { CONN_LABEL, formatAge, formatCount, formatDateTime, formatInt, formatKRW, formatMs, formatPercent, formatTime } from '../shared/format'
import { ConnBadge, Kpi, Region } from '../ui/common'
import { MultiLine, type SeriesDef } from '../ui/charts'
import { useSeriesColors } from '../ui/chartkit'

const dot = (s: ConnStatus) => ({ CONNECTED: 'success', DEGRADED: 'warning', DISCONNECTED: 'error' } as const)[s]
const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length)

export default function CollectorScreen() {
  const c = useSeriesColors()
  const { token } = theme.useToken()
  const [src, setSrc] = useState<'ALL' | 'UPBIT' | 'KIS'>('ALL')
  const [refreshing, setRefreshing] = useState(false)
  const [eSrc, setESrc] = useState('ALL')
  const [eLevel, setELevel] = useState('ALL')
  const [eRes, setERes] = useState('ALL')
  const refresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 900) }
  const pick = (id: 'UPBIT' | 'KIS') => setSrc(src === id ? 'ALL' : id)

  const lat = C.latency
  const series = useMemo<SeriesDef[]>(() => {
    const t = (x: string) => `2026-11-13T${x}`
    const out: SeriesDef[] = []
    if (src !== 'KIS') out.push({ name: 'Upbit 지연', color: c.primary, data: lat.map((p) => ({ time: t(p.time), value: p.upbitMs })), fmt: formatMs })
    if (src !== 'UPBIT') out.push({ name: '한국투자증권 지연', color: c.warn, data: lat.map((p) => ({ time: t(p.time), value: p.kisMs })), fmt: formatMs })
    out.push({ name: '초당 이벤트 수', color: c.success, scale: 'left', dashed: true, data: lat.map((p) => ({ time: t(p.time), value: p.eventsPerSec })), fmt: (v) => `${formatInt(v)}/s` })
    return out
  }, [src, c, lat])

  const errors = useMemo(() => C.errors.filter((e) => (eSrc === 'ALL' ? src === 'ALL' || e.source === src : e.source === eSrc) && (eLevel === 'ALL' || e.level === eLevel) && (eRes === 'ALL' || (eRes === 'Y') === e.resolved)), [eSrc, eLevel, eRes, src])
  const disconnected = C.sources.filter((s) => s.status === 'DISCONNECTED')
  const worstExt: ConnStatus = C.sources.some((s) => s.status === 'DISCONNECTED') ? 'DISCONNECTED' : C.sources.some((s) => s.status === 'DEGRADED') ? 'DEGRADED' : 'CONNECTED'

  const chCols: TableColumnsType<CollectorChannel> = [
    { title: '채널', dataIndex: 'channel', width: 70 }, { title: '상태', dataIndex: 'status', align: 'center', render: (v: ConnStatus) => <ConnBadge status={v} /> },
    { title: '지연', dataIndex: 'latencyMs', align: 'right', render: (v: number) => formatMs(v) }, { title: '마지막 수신', dataIndex: 'lastMessageAt', render: (v: string) => formatTime(v) },
  ]
  const redisCols: TableColumnsType<RedisPriceRow> = [
    { title: '키', dataIndex: 'key' }, { title: '종목', dataIndex: 'name' }, { title: '가격', dataIndex: 'price', align: 'right', render: (v: number) => formatKRW(v) },
    { title: '갱신 시각', dataIndex: 'updatedAt', render: (v: string) => formatTime(v) }, { title: '경과', dataIndex: 'ageMs', align: 'right', sorter: (a, b) => a.ageMs - b.ageMs, render: (v: number) => formatMs(v) },
  ]
  const pgCols: TableColumnsType<PostgresTable> = [
    { title: '테이블', dataIndex: 'name' }, { title: '행 수', dataIndex: 'rows', align: 'right', render: (v: number) => formatInt(v) }, { title: '마지막 batch 시각', dataIndex: 'lastBatchAt', render: (v: string) => formatDateTime(v) },
  ]
  const errCols: TableColumnsType<CollectorError> = [
    { title: '시각', dataIndex: 'at', width: 150, defaultSortOrder: 'descend', sorter: (a, b) => a.at.localeCompare(b.at), render: (v: string) => v.replace('T', ' ') },
    { title: '출처', dataIndex: 'source', align: 'center', width: 100, render: (v: string) => <Tag style={{ marginInlineEnd: 0 }}>{v}</Tag> },
    { title: '수준', dataIndex: 'level', align: 'center', width: 90, sorter: (a, b) => a.level.localeCompare(b.level), render: (v: string) => <Tag color={v === 'ERROR' ? 'error' : 'warning'} style={{ marginInlineEnd: 0 }}>{v}</Tag> },
    { title: '코드', dataIndex: 'code', width: 170 }, { title: '메시지', dataIndex: 'message', ellipsis: true },
    { title: '해결 여부', dataIndex: 'resolved', align: 'center', width: 100, render: (v: boolean) => <Badge status={v ? 'success' : 'processing'} text={v ? '해결' : '진행 중'} /> },
  ]
  const stat = (k: 'upbitMs' | 'kisMs') => { const v = lat.map((p) => p[k]); return { now: v[v.length - 1], avg: avg(v), max: Math.max(...v) } }
  const su = stat('upbitMs'), sk = stat('kisMs')

  return (
    <div className="flex flex-col gap-3">
      <Card size="small">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Space><Typography.Text>기준 시각 <strong>{formatDateTime(C.asOf)}</strong></Typography.Text><Typography.Text type="secondary">10초 자동 갱신</Typography.Text><Button size="small" icon={<ReloadOutlined spin={refreshing} />} onClick={refresh}>새로고침</Button></Space>
          {src !== 'ALL' && <Tag closable onClose={() => setSrc('ALL')}>소스 필터: {src === 'UPBIT' ? 'Upbit' : '한국투자증권'}</Tag>}
        </div>
        <Steps className="mt-3" size="small" current={4}
          items={[
            { title: '외부 API (WebSocket/REST)', status: worstExt === 'CONNECTED' ? 'finish' : 'error', content: <Badge status={dot(worstExt)} text={CONN_LABEL[worstExt]} /> },
            { title: '이벤트 버퍼', status: C.buffer.dropped24h > 0 ? 'error' : 'finish', content: <Badge status={C.buffer.dropped24h > 0 ? 'warning' : 'success'} text={C.buffer.dropped24h > 0 ? `폐기 ${C.buffer.dropped24h}건` : '정상'} /> },
            { title: 'Redis (최신가)', status: 'finish', content: <Badge status={dot(C.redis.status)} text={CONN_LABEL[C.redis.status]} /> },
            { title: 'PostgreSQL (히스토리 batch)', status: 'finish', content: <Badge status={dot(C.postgres.status)} text={CONN_LABEL[C.postgres.status]} /> },
          ]} />
      </Card>
      <Region title="소스 연결" rows={3}>
        <Row gutter={[12, 12]}>
          {C.sources.map((s) => (
            <Col key={s.id} xs={24} lg={12}>
              <Card size="small" type="inner" hoverable onClick={() => pick(s.id)} style={src === s.id ? { borderColor: token.colorPrimary } : undefined}
                title={<Space>{s.name}<ConnBadge status={s.status} /></Space>}>
                <Space orientation="vertical" className="w-full" size={8}>
                  {s.status === 'DISCONNECTED' && <Alert type="error" showIcon title={`${s.name} 연결이 끊겼습니다`} action={<Button size="small" onClick={(e) => e.stopPropagation()}>재연결 시도</Button>} />}
                  <Descriptions size="small" column={3} items={[
                    { key: 'a', label: '연결 시작', children: formatDateTime(s.connectedSince) }, { key: 'b', label: '24시간 재연결', children: formatCount(s.reconnects24h, '회') }, { key: 'c', label: '구독 종목', children: formatCount(s.subscribedSymbols, '개') },
                  ]} />
                  <div><Typography.Text type="secondary">WebSocket 슬롯 </Typography.Text><strong>{s.wsSlotsUsed}/{s.wsSlotsMax}</strong><Progress percent={Math.round((s.wsSlotsUsed / s.wsSlotsMax) * 100)} size="small" showInfo={false} /></div>
                  <Table<CollectorChannel> size="small" rowKey="channel" pagination={false} columns={chCols} dataSource={s.channels} />
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
        {disconnected.length === 0 && <div />}
      </Region>
      <Region title="WebSocket 지연 (최근 60분)">
        <Row gutter={[16, 8]} className="mb-2">
          <Col xs={24} md={12}><Kpi title="Upbit" sub={`60분 평균 ${formatMs(su.avg)} · 최대 ${formatMs(su.max)}`}>{formatMs(su.now)}</Kpi></Col>
          <Col xs={24} md={12}><Kpi title="한국투자증권" sub={`60분 평균 ${formatMs(sk.avg)} · 최대 ${formatMs(sk.max)}`}>{formatMs(sk.now)}</Kpi></Col>
        </Row>
        <MultiLine series={series} height={240} />
      </Region>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={12}>
          <Region title="Redis 최신가" rows={4}>
            <Descriptions size="small" column={{ xs: 2, md: 5 }} layout="vertical" className="mb-2" items={[
              { key: 's', label: '상태', children: <ConnBadge status={C.redis.status} /> }, { key: 'u', label: '마지막 갱신', children: formatTime(C.redis.lastUpdateAt) },
              { key: 'k', label: '키 수', children: formatInt(C.redis.keys) }, { key: 'm', label: '메모리', children: `${C.redis.memoryMb} MB` }, { key: 'h', label: '적중률', children: formatPercent(C.redis.hitRate, 1) },
            ]} />
            <Table<RedisPriceRow> size="small" rowKey="key" pagination={false} columns={redisCols} dataSource={C.redis.latest} />
          </Region>
        </Col>
        <Col xs={24} xl={12}>
          <Region title="PostgreSQL 히스토리 적재" rows={4}>
            <Descriptions size="small" column={{ xs: 2, md: 4 }} layout="vertical" className="mb-2" items={[
              { key: 'a', label: '적재 총 행 수', children: formatInt(C.postgres.totalRows) }, { key: 'b', label: '오늘 적재', children: formatInt(C.postgres.todayRows) },
              { key: 'c', label: '24시간 batch', children: formatCount(C.postgres.batches24h) }, { key: 'd', label: '평균 batch 크기', children: formatInt(C.postgres.avgBatchSize) },
              { key: 'e', label: '평균 소요', children: formatMs(C.postgres.avgBatchMs) }, { key: 'f', label: '실패 batch', children: formatCount(C.postgres.failedBatches24h) }, { key: 'g', label: '마지막 batch', children: formatTime(C.postgres.lastBatchAt) },
            ]} />
            <Table<PostgresTable> size="small" rowKey="name" pagination={false} columns={pgCols} dataSource={C.postgres.tables} />
          </Region>
        </Col>
      </Row>
      <Region title="이벤트 버퍼" rows={2}>
        <Row gutter={[16, 8]} align="middle">
          <Col xs={24} md={12}>
            <Typography.Text>대기 <strong>{formatInt(C.buffer.pending)}</strong> / 용량 {formatInt(C.buffer.capacity)}</Typography.Text>
            <Progress percent={C.buffer.usagePct} status={C.buffer.usagePct >= 80 ? 'exception' : 'normal'} format={(p) => `${p}%`} />
          </Col>
          <Col xs={24} md={12}>
            <Descriptions size="small" column={1} items={[
              { key: 'p', label: 'flush 정책', children: C.buffer.flushPolicy }, { key: 'l', label: '마지막 flush', children: formatTime(C.buffer.lastFlushAt) },
              { key: 'd', label: '24시간 폐기', children: formatCount(C.buffer.dropped24h) },
            ]} />
          </Col>
        </Row>
        {C.buffer.dropped24h > 0 && <Alert className="mt-2" type="warning" showIcon title={`최근 24시간 동안 ${C.buffer.dropped24h}건의 이벤트가 폐기되었습니다 (경과 ${formatAge(3600)} 기준 집계)`} />}
      </Region>
      <Region title="오류 로그" empty={errors.length === 0} emptyText="기록된 오류가 없습니다"
        extra={<Space wrap>
          <Select size="small" style={{ width: 130 }} value={eSrc} onChange={setESrc} options={[{ value: 'ALL', label: '출처: 전체' }, ...['UPBIT', 'KIS', 'REDIS', 'POSTGRES', 'BUFFER'].map((v) => ({ value: v, label: v }))]} />
          <Select size="small" style={{ width: 120 }} value={eLevel} onChange={setELevel} options={[{ value: 'ALL', label: '수준: 전체' }, { value: 'WARN', label: 'WARN' }, { value: 'ERROR', label: 'ERROR' }]} />
          <Select size="small" style={{ width: 130 }} value={eRes} onChange={setERes} options={[{ value: 'ALL', label: '해결: 전체' }, { value: 'Y', label: '해결' }, { value: 'N', label: '진행 중' }]} />
        </Space>}>
        <Table<CollectorError> size="small" rowKey="id" columns={errCols} dataSource={errors} pagination={{ pageSize: 10, showSizeChanger: false, showTotal: (t) => `총 ${t}건` }}
          expandable={{ expandedRowRender: (e) => <Typography.Text>{e.message}</Typography.Text>, expandRowByClick: true }} />
      </Region>
    </div>
  )
}
